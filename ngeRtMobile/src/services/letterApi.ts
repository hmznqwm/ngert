import { localLetterTemplates } from '../data/letterTemplates';
import { GeneratedLetter, GenerateLetterPayload, TemplateItem } from '../types/letterTypes';
import { generateLocalLetterPdf } from './localPdfService';

export async function fetchTemplates(): Promise<TemplateItem[]> {
  return localLetterTemplates;
}

export async function generateLetter(payload: GenerateLetterPayload): Promise<GeneratedLetter> {
  return generateLocalLetterPdf(payload);
}

export function resolvePdfDownloadUrl(pdfUrl: string): string {
  return pdfUrl;
}
