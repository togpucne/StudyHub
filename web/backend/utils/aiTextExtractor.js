import crypto from 'crypto';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import * as xlsx from 'xlsx';
import AiConversation from '../models/ai/aiConversation.model.js';

export class ExtractionError extends Error {
  constructor(message, statusCode = 422) {
    super(message);
    this.name = 'ExtractionError';
    this.statusCode = statusCode;
  }
}



/**
 * Compute SHA-256 hash of a file buffer
 */
export function computeBufferHash(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Check if the document text is already cached in database by hash
 */
export async function getCachedDocumentText(hash) {
  try {
    const existing = await AiConversation.findOne(
      { 'documents.hash': hash },
      { 'documents.$': 1 }
    ).lean();

    if (existing && existing.documents && existing.documents.length > 0) {
      return existing.documents[0].text;
    }
  } catch (err) {
    // Non-blocking cache lookup error
  }
  return null;
}

/**
 * Extract plain text from PDF, DOCX, or XLSX buffer
 */
export async function extractTextFromFile({ buffer, mime, filename = '' }) {
  const hash = computeBufferHash(buffer);

  // 1. Check cache by hash
  const cachedText = await getCachedDocumentText(hash);
  if (cachedText) {
    return { text: cachedText, hash, cached: true };
  }

  let text = '';
  const lowerName = filename.toLowerCase();

  // 2. Extract based on format
  if (
    mime === 'application/pdf' ||
    lowerName.endsWith('.pdf')
  ) {
    let parser;
    try {
      parser = new PDFParse({ data: buffer });
      const result = await parser.getText({
        pageJoiner: '\n--- [Trang page_number/total_number] ---\n',
      });
      text = result.text || '';
    } catch (err) {
      throw new ExtractionError(
        `Không thể đọc nội dung file PDF: ${err.message || 'File hỏng hoặc không đúng định dạng.'}`,
        422
      );
    } finally {
      if (parser) {
        await parser.destroy().catch(() => { });
      }
    }
  } else if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/msword' ||
    lowerName.endsWith('.docx') ||
    lowerName.endsWith('.doc')
  ) {
    try {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value || '';
    } catch (err) {
      throw new ExtractionError(
        `Không thể đọc nội dung file Word: ${err.message || 'File hỏng hoặc không đúng định dạng.'}`,
        422
      );
    }
  } else if (
    mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mime === 'application/vnd.ms-excel' ||
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls')
  ) {
    try {
      const workbook = xlsx.read(buffer, { type: 'buffer' });
      const sheetTexts = [];
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        if (sheet) {
          const csv = xlsx.utils.sheet_to_csv(sheet);
          if (csv && csv.trim()) {
            sheetTexts.push(`=== Sheet: [${sheetName}] ===\n${csv}`);
          }
        }
      }
      text = sheetTexts.join('\n\n');
    } catch (err) {
      throw new ExtractionError(
        `Không thể đọc nội dung file Excel: ${err.message || 'File hỏng hoặc không đúng định dạng.'}`,
        422
      );
    }
  } else {
    throw new ExtractionError(
      `Định dạng file không được hỗ trợ (${mime || 'không xác định'}). Chỉ chấp nhận PDF, DOCX, XLSX.`,
      400
    );
  }

  // 3. Validate extracted text length (< 200 characters usually indicates scanned images or empty files)
  const trimmedText = text.trim();
  if (trimmedText.length < 200) {
    throw new ExtractionError(
      'Tài liệu không có đủ văn bản (dưới 200 ký tự). Có thể đây là file PDF dạng scan/ảnh hoặc tài liệu rỗng, vui lòng tải tài liệu có văn bản có thể chọn và sao chép được.',
      422
    );
  }

  return { text: trimmedText, hash, cached: false };
}
