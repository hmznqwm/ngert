export interface TemplateField {
  key: string;
  label: string;
  fieldType: 'text' | 'number' | 'multiline' | 'select';
  placeholder: string;
  required: boolean;
  options?: string[] | null;
}

export interface TemplateItem {
  id: number;
  code: string;
  name: string;
  description: string;
  fields: TemplateField[];
}

export interface GeneratedLetter {
  id: number;
  templateCode: string;
  templateName: string;
  letterNumber: string;
  recipientName: string;
  pdfFilename: string;
  pdfUrl: string;
  createdAt: string;
}

export interface GenerateLetterPayload {
  templateCode: string;
  fields: Record<string, string>;
}
