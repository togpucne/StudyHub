/**
 * Intelligent Text Chunker with Sliding Window & Semantic Boundaries
 * Chia nhỏ văn bản thành các đoạn (Chunks) có độ chồng lấp (Overlap) theo chuẩn RAG
 */

/**
 * Chia một văn bản lớn thành mảng các chunks nhỏ có overlap
 * @param {string} rawText
 * @param {object} options - { chunkSize: 450, chunkOverlap: 50 }
 * @returns {Array<{ chunkIndex: number, content: string, charCount: number }>}
 */
export function chunkText(rawText, options = {}) {
  const { chunkSize = 450, chunkOverlap = 50 } = options;

  if (!rawText || typeof rawText !== 'string') return [];

  // Chuẩn hóa khoảng trắng thừa
  const text = rawText.replace(/\r\n/g, '\n').replace(/\t/g, ' ').trim();
  if (text.length <= chunkSize) {
    return [
      {
        chunkIndex: 0,
        content: text,
        charCount: text.length,
      },
    ];
  }

  const chunks = [];
  let startIndex = 0;
  let chunkIndex = 0;

  while (startIndex < text.length) {
    let endIndex = startIndex + chunkSize;

    if (endIndex >= text.length) {
      const finalChunk = text.slice(startIndex).trim();
      if (finalChunk.length > 0) {
        chunks.push({
          chunkIndex,
          content: finalChunk,
          charCount: finalChunk.length,
        });
      }
      break;
    }

    // Tìm ranh giới ngữ nghĩa tự nhiên gần endIndex nhất để không bị cắt ngang giữa từ hoặc câu
    // Ưu tiên: 1. Đoạn văn (\n\n) -> 2. Hết câu (. ? !) -> 3. Xuống dòng (\n) -> 4. Dấu phẩy / Dấu cách
    let naturalBreak = -1;
    const windowSlice = text.slice(startIndex + Math.floor(chunkSize * 0.7), endIndex + 50);
    const windowOffset = startIndex + Math.floor(chunkSize * 0.7);

    const paragraphBreak = windowSlice.lastIndexOf('\n\n');
    const sentenceBreak = Math.max(
      windowSlice.lastIndexOf('. '),
      windowSlice.lastIndexOf('? '),
      windowSlice.lastIndexOf('! ')
    );
    const lineBreak = windowSlice.lastIndexOf('\n');
    const spaceBreak = windowSlice.lastIndexOf(' ');

    if (paragraphBreak !== -1) {
      naturalBreak = windowOffset + paragraphBreak + 2;
    } else if (sentenceBreak !== -1) {
      naturalBreak = windowOffset + sentenceBreak + 2;
    } else if (lineBreak !== -1) {
      naturalBreak = windowOffset + lineBreak + 1;
    } else if (spaceBreak !== -1) {
      naturalBreak = windowOffset + spaceBreak + 1;
    } else {
      naturalBreak = endIndex;
    }

    const chunkContent = text.slice(startIndex, naturalBreak).trim();
    if (chunkContent.length > 0) {
      chunks.push({
        chunkIndex,
        content: chunkContent,
        charCount: chunkContent.length,
      });
      chunkIndex++;
    }

    // Tiến tới đoạn tiếp theo, lùi lại một khoảng chunkOverlap để giữ ngữ cảnh liền mạch
    startIndex = naturalBreak - chunkOverlap;
    if (startIndex <= 0 || startIndex >= text.length) {
      break;
    }
  }

  return chunks;
}

export default {
  chunkText,
};
