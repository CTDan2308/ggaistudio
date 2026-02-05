
import { GoogleGenAI } from "@google/genai";
import { SaleRecord } from "./types";

// Always use process.env.API_KEY directly for initialization as per guidelines
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getSalesInsights = async (sales: SaleRecord[]): Promise<string> => {
  if (sales.length === 0) return "Chưa có dữ liệu bán hàng để phân tích.";

  const summary = sales.map(s => ({
    time: s.timestamp,
    total: s.totalAmount,
    items: s.items.map(i => `${i.name} x${i.quantity}`).join(", ")
  }));

  const prompt = `Đây là dữ liệu bán hàng gần đây: ${JSON.stringify(summary)}. 
  Hãy viết một bản tóm tắt ngắn gọn (khoảng 2-3 câu) về tình hình kinh doanh, món nào bán chạy nhất và lời khuyên tăng doanh thu. 
  Trả lời bằng tiếng Việt, phong cách chuyên nghiệp, thân thiện.`;

  try {
    const response = await ai.models.generateContent({
      // Basic text task uses gemini-3-flash-preview
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    // Access the text property directly (it's a getter, not a method)
    return response.text || "Không thể lấy thông tin phân tích lúc này.";
  } catch (error) {
    console.error("Gemini Insight Error:", error);
    return "Đã xảy ra lỗi khi kết nối với AI.";
  }
};
