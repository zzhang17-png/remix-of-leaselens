import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { analysisRequestSchema, extractionJsonSchema, groundExtraction, replySentences, sentQuestions, replySourceLabel } from './gmail-analysis';
import { replyAnalysisInstructions } from './gmail-analysis-prompt';

export const analyzeGmailReply = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => analysisRequestSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: receipt, error } = await context.supabase.from('gmail_send_receipts').select('gmail_message_id,gmail_thread_id,sent_at,status,body').eq('id', data.receiptId).eq('user_id', context.userId).maybeSingle();
    if (error || !receipt || receipt.status !== 'sent') throw new Error('No sent LeaseLens Gmail record is available for this account.');
    const key = process.env['LOVABLE_API_KEY']; const connection = process.env['GOOGLE_MAIL_API_KEY'];
    const { checkGoogleIdentity } = await import('./google-integration-status');
    const identity = await checkGoogleIdentity('gmail', key, connection);
    if (!identity.connected || !key || !connection) throw new Error(identity.error ?? 'The named demo Gmail connection is unavailable.');
    const { retrieveSavedThread } = await import('./gmail-replies');
    const retrieved = await retrieveSavedThread(receipt, key, connection);
    if (retrieved.error) throw new Error(retrieved.error);
    const reply = retrieved.replies.find(r => r.id === data.replyId);
    if (!reply?.body.trim()) throw new Error('No readable real reply was found in this saved conversation.');
    if (reply.body.length > 50000) throw new Error('This reply is too long for a safe summary. The original remains available.');
    const sentences = replySentences(reply.body); const questions = sentQuestions(receipt.body);
    if (!sentences.length) throw new Error('No original reply-author text is available to analyze. Quoted email history is excluded.');
    const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
    try {
      const result = await generateResponse({
        model: 'openai/gpt-6-astra',
        instructions: replyAnalysisInstructions(replySourceLabel(reply.body)),
        input: JSON.stringify({ outputFormat: 'JSON', replySentences: sentences.map((sentence, id) => ({ id, sentence })), questions: questions.map((question, id) => ({ id, question })) }),
        text: { format: { type: 'json_schema', name: 'grounded_reply', strict: true, schema: extractionJsonSchema } },
      });
      if (result.status !== 'completed' || result.error) throw new Error('AI analysis did not complete. No extracted information was saved.');
      const text = result.output.flatMap(item => item.type === 'message' ? item.content.flatMap(content => content.type === 'output_text' ? [content.text] : []) : []).join('');
      if (!text) throw new Error('AI returned no usable summary or declined this request.');
      return { analysis: groundExtraction(JSON.parse(text), reply.body, questions, new Date().toISOString()), reply };
    } catch (error) {
      if (error instanceof GatewayError) {
        console.error('Gmail summary AI failure', { code: error.code, ids: error.ids, outcome: error.outcome });
        throw new Error(error.httpStatus === 402 ? 'AI credits are required to analyze this reply. No simulated summary was substituted.' : 'Live AI analysis is unavailable or did not complete. No simulated summary was substituted; your original reply is unchanged.');
      }
      throw new Error('AI could not produce a safely grounded summary. No information was saved; the original reply is unchanged.');
    }
  });