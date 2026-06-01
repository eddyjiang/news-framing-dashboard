import { NextRequest } from 'next/server';
import { scrapeArticle } from '@/lib/scraper';
import { MODELS, callModel } from '@/lib/models';
import { annotateAndScore } from '@/lib/annotate';
import { computeAllDimensions, computeDivergence } from '@/lib/analysis';
import type { RawModelResult, SSEEvent } from '@/lib/types';

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { url, pastedText, pastedTitle } = body as {
    url?: string;
    pastedText?: string;
    pastedTitle?: string;
  };

  if (!url && !pastedText) {
    return new Response(JSON.stringify({ error: 'url or pastedText required' }), { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      function send(event: SSEEvent) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      }

      try {
        // Step 1: get article content
        let article;
        if (pastedText) {
          article = {
            url: '',
            title: pastedTitle || 'Pasted article',
            text: pastedText.slice(0, 7000),
            domain: 'pasted',
            wordCount: pastedText.split(/\s+/).length,
          };
        } else {
          try {
            article = await scrapeArticle(url!);
          } catch (e) {
            send({ type: 'error', data: { message: (e as Error).message } });
            controller.close();
            return;
          }
        }

        send({ type: 'article', data: article });

        // Step 2: call all 5 models in parallel; stream each summary as it finishes
        const rawResults: RawModelResult[] = [];

        await Promise.allSettled(
          MODELS.map(async (model) => {
            const t0 = Date.now();
            try {
              const analysis = await callModel(model, article.text, article.title);
              const result: RawModelResult = {
                modelId: model.id,
                analysis,
                durationMs: Date.now() - t0,
              };
              rawResults.push(result);
              send({ type: 'model_raw', data: result });
            } catch (e) {
              const result: RawModelResult = {
                modelId: model.id,
                analysis: null,
                error: (e as Error).message,
                durationMs: Date.now() - t0,
              };
              rawResults.push(result);
              send({ type: 'model_raw', data: result });
            }
          })
        );

        // Step 3: blind annotation + scoring — one model sees all summaries without
        // knowing which AI wrote which, then annotates actors/phrases and assigns scores.
        const successfulResults = rawResults.filter((r) => r.analysis !== null);
        if (successfulResults.length >= 2) {
          const summaries = successfulResults.map((r) => ({
            modelId: r.modelId,
            summary: r.analysis!.summary,
          }));

          const annotated = await annotateAndScore(summaries);
          const processed = computeAllDimensions(successfulResults, annotated);
          const divergence = computeDivergence(processed);
          send({ type: 'analysis_complete', data: { results: processed, divergence } });
        }

        send({ type: 'done' });
      } catch (e) {
        send({ type: 'error', data: { message: (e as Error).message } });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
