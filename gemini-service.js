/**
 * Gemini Service - AI comparison using Google Gemini API
 */

const GeminiService = {
    API_URL: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',

    /**
     * Compare two documents using Gemini AI
     * @param {string} originalBase64 - Base64 encoded original file
     * @param {string} originalMimeType - MIME type of original file
     * @param {string} scanBase64 - Base64 encoded scan file
     * @param {string} scanMimeType - MIME type of scan file
     * @param {string} apiKey - Gemini API key
     * @returns {Object} Comparison result
     */
    async compareDocuments(originalBase64, originalMimeType, scanBase64, scanMimeType, apiKey) {
        const prompt = `Bạn là chuyên gia phân tích tài liệu. Hãy so sánh 2 tài liệu này:
- Tài liệu 1: File GỐC (original)
- Tài liệu 2: File SCAN (có thể là bản scan hoặc chụp từ camera)

Hãy phân tích CHI TIẾT và trả về kết quả theo định dạng JSON sau:
{
    "similarity_score": <số từ 0-100 thể hiện độ tương đồng>,
    "summary": "<tóm tắt ngắn gọn kết quả so sánh>",
    "matches": [
        "<nội dung giống nhau 1>",
        "<nội dung giống nhau 2>"
    ],
    "differences": [
        "<nội dung khác nhau 1: mô tả cụ thể sự khác biệt>",
        "<nội dung khác nhau 2: mô tả cụ thể sự khác biệt>"
    ],
    "visual_regions": [
        {
            "type": "match",
            "description": "<mô tả vùng giống nhau>",
            "x": <0-100 phần trăm từ cạnh trái>,
            "y": <0-100 phần trăm từ cạnh trên>,
            "width": <0-100 phần trăm chiều rộng vùng>,
            "height": <0-100 phần trăm chiều cao vùng>
        },
        {
            "type": "diff",
            "description": "<mô tả vùng khác nhau>",
            "x": <0-100>,
            "y": <0-100>,
            "width": <0-100>,
            "height": <0-100>
        }
    ],
    "warnings": [
        "<cảnh báo về chất lượng scan hoặc vấn đề khác nếu có>"
    ]
}

LƯU Ý QUAN TRỌNG:
- Xác định TỌA ĐỘ CHÍNH XÁC của từng vùng khác biệt (x, y, width, height tính theo %)
- Ưu tiên đánh dấu các vùng có sự khác biệt rõ ràng (chữ ký, con dấu, ngày tháng, số liệu)
- Mỗi vùng khác biệt cần có mô tả cụ thể
- Kiểm tra cả layout, font chữ, và nội dung
- Trả về JSON thuần túy, không có markdown hay text khác`;

        const requestBody = {
            contents: [{
                parts: [
                    {
                        inlineData: {
                            mimeType: originalMimeType,
                            data: originalBase64
                        }
                    },
                    {
                        inlineData: {
                            mimeType: scanMimeType,
                            data: scanBase64
                        }
                    },
                    {
                        text: prompt
                    }
                ]
            }],
            generationConfig: {
                temperature: 0.1,
                topP: 0.8,
                topK: 40,
                maxOutputTokens: 4096
            }
        };

        try {
            const response = await fetch(`${this.API_URL}?key=${apiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || 'API request failed');
            }

            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!text) {
                throw new Error('No response from Gemini');
            }

            // Parse JSON from response
            return this.parseResponse(text);
        } catch (error) {
            console.error('Gemini API error:', error);
            throw error;
        }
    },

    /**
     * Analyze single image for real-time camera overlay
     * @param {string} originalBase64 - Base64 of original document
     * @param {string} originalMimeType - MIME type
     * @param {string} frameBase64 - Base64 of camera frame
     * @param {string} apiKey - API key
     * @returns {Object} Quick analysis result
     */
    async analyzeFrame(originalBase64, originalMimeType, frameBase64, apiKey) {
        const prompt = `So sánh nhanh 2 hình ảnh này và xác định các vùng:
- Hình 1: Tài liệu gốc
- Hình 2: Hình chụp camera

Trả về JSON với định dạng:
{
    "regions": [
        {
            "type": "match" | "diff",
            "x": <0-100 phần trăm từ trái>,
            "y": <0-100 phần trăm từ trên>,
            "width": <0-100 phần trăm chiều rộng>,
            "height": <0-100 phần trăm chiều cao>
        }
    ],
    "overall_match": <0-100>
}

Chỉ trả về JSON, không có text khác.`;

        const requestBody = {
            contents: [{
                parts: [
                    {
                        inlineData: {
                            mimeType: originalMimeType,
                            data: originalBase64
                        }
                    },
                    {
                        inlineData: {
                            mimeType: 'image/jpeg',
                            data: frameBase64
                        }
                    },
                    { text: prompt }
                ]
            }],
            generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 1024
            }
        };

        try {
            const response = await fetch(`${this.API_URL}?key=${apiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                throw new Error('API request failed');
            }

            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            return this.parseResponse(text);
        } catch (error) {
            console.error('Frame analysis error:', error);
            return null;
        }
    },

    /**
     * Parse JSON response from Gemini
     */
    parseResponse(text) {
        try {
            // Try to extract JSON from response
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            throw new Error('No JSON found in response');
        } catch (error) {
            console.error('Parse error:', error);
            // Return default structure
            return {
                similarity_score: 0,
                summary: 'Không thể phân tích kết quả',
                matches: [],
                differences: ['Lỗi phân tích: ' + error.message],
                regions: [],
                warnings: ['Vui lòng thử lại']
            };
        }
    },

    /**
     * Convert file to base64
     */
    async fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const base64 = reader.result.split(',')[1];
                resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    /**
     * Get MIME type for file
     */
    getMimeType(file) {
        if (file.type) return file.type;

        const ext = file.name.split('.').pop().toLowerCase();
        const mimeTypes = {
            'pdf': 'application/pdf',
            'jpg': 'image/jpeg',
            'jpeg': 'image/jpeg',
            'png': 'image/png',
            'gif': 'image/gif',
            'webp': 'image/webp'
        };
        return mimeTypes[ext] || 'application/octet-stream';
    }
};
