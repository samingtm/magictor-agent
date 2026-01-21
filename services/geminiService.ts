import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { InputType, ArticleType, Topic, SourceItem, Platform, CarouselData, RewriteStyle } from "../types";
import * as pdfjsLib from 'pdfjs-dist';

// Explicitly set the worker source for pdfjs-dist to work in the browser without a bundler
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

// Primary and Fallback models
const PRIMARY_MODEL = "gemini-3-pro-preview";
const FALLBACK_MODEL = "gemini-3-flash-preview";
const EDIT_MODEL = "gemini-3-pro-preview";

const ai = new GoogleGenAI({ apiKey });

// Safety settings to prevent aggressive blocking of content
const safetySettings = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
];

/**
 * Retry helper for transient API errors (500, 503) and Rate Limits (429)
 */
async function withRetry<T>(fn: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const status = error.status || error.code || error?.error?.code || error?.error?.status;
    const msg = error.message || error?.error?.message || JSON.stringify(error);

    // Check for Rate Limit (429)
    const isRateLimit = status === 429 ||
      String(status) === 'RESOURCE_EXHAUSTED' ||
      msg.includes('429') ||
      msg.includes('quota') ||
      msg.includes('RESOURCE_EXHAUSTED');

    const isServerErr = status === 500 || status === 503;
    const isNetworkError = msg.includes('Failed to fetch') || msg.includes('NetworkError');

    if (retries > 0 && (isRateLimit || isServerErr || isNetworkError)) {
      // For Rate Limits, start with at least 4 seconds, doubling each time
      let nextDelay = delay;
      if (isRateLimit && nextDelay < 4000) {
        nextDelay = 4000;
      }

      const jitter = Math.random() * 1000;
      const waitTime = nextDelay + jitter;

      console.warn(`API Error ${status} (${isRateLimit ? 'Rate Limit' : 'Server'}), retrying in ${Math.round(waitTime)}ms... (${retries} attempts left)`);

      await new Promise(resolve => setTimeout(resolve, waitTime));

      // Exponential backoff: multiply delay by 2
      return withRetry(fn, retries - 1, nextDelay * 2);
    }
    throw error;
  }
}

/**
 * Extracts text content from a PDF file using pdfjs-dist.
 */
export const extractTextFromPdf = async (file: File): Promise<string> => {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';

    // Limit page parsing for performance
    const maxPages = Math.min(pdf.numPages, 20);

    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');

      fullText += `\n--- Page ${i} ---\n${pageText}`;
    }

    return fullText;
  } catch (error) {
    console.error("PDF Parsing Error:", error);
    throw new Error("Failed to extract text from PDF.");
  }
};

/**
 * Helper to construct prompt parts from sources
 */
const buildPromptParts = (sources: SourceItem[]) => {
  let parts: any[] = [];
  let hasWebSource = false;

  // Paid tier allows for larger context.
  const MAX_CHARS_PER_SOURCE = 50000;

  sources.forEach((source, index) => {
    if (!source.content || !source.content.trim()) return;

    let cleanContent = source.content;
    const sourceId = index + 1;

    if (cleanContent.length > MAX_CHARS_PER_SOURCE) {
      cleanContent = cleanContent.substring(0, MAX_CHARS_PER_SOURCE) + "\n...[Content Truncated]...";
    }

    const sourceLabel = `[Additional Material #${sourceId}]`;
    const sourceUrl = source.type === InputType.URL || source.type === InputType.YOUTUBE ? ` (URL: ${source.content})` : '';

    if (source.type === InputType.PDF) {
      parts.push({
        text: `${sourceLabel} [File: "${source.fileName}"]${sourceUrl}\n${cleanContent}`
      });
    } else if (source.type === InputType.YOUTUBE) {
      parts.push({
        text: `${sourceLabel} [YouTube Video Source]: ${cleanContent}\n\nINSTRUCTION: This is a YouTube video URL. You MUST use the 'googleSearch' tool to find information about this video (transcript, summary, reviews). Do not say you cannot watch it. Synthesize the video content from search results.`
      });
      hasWebSource = true;
    } else if (source.type === InputType.URL) {
      parts.push({ text: `${sourceLabel} [Source URL]: ${cleanContent}` });
      hasWebSource = true;
    } else {
      parts.push({ text: `${sourceLabel} [Text Snippet]:\n"${cleanContent}"` });
    }
  });

  return { parts, hasWebSource };
};

/**
 * Robustly parses topics from model output.
 */
const parseTopicsFromText = (text: string): Topic[] => {
  // Remove markdown code blocks
  let cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
  let topics: Topic[] = [];

  // STAGE 1: Robust JSON Array Extraction
  try {
    // Find the first '[' and the last ']' to isolate the JSON array
    const firstBracket = cleanText.indexOf('[');
    const lastBracket = cleanText.lastIndexOf(']');

    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
      const jsonCandidate = cleanText.substring(firstBracket, lastBracket + 1);
      const parsed = JSON.parse(jsonCandidate);

      if (Array.isArray(parsed)) {
        topics = parsed.map((item: any) => ({
          headline: item.headline || item.title || item.HEADLINE || "Untitled Topic",
          description: item.description || item.summary || item.DESCRIPTION || "No description provided.",
          angle: item.angle || item.hook || item.ANGLE || "General perspective"
        }));
      }
    }
  } catch (e) {
    console.warn("Stage 1 (Strict JSON) parsing failed:", e);
  }

  // STAGE 2: Loose Object Extraction (Fallback)
  if (topics.length === 0) {
    try {
      // Look for individual objects that look like topics
      const objectRegex = /\{[\s\S]*?("headline"|"title"|"HEADLINE")[\s\S]*?\}/g;
      const matches = cleanText.match(objectRegex);

      if (matches) {
        matches.forEach(matchStr => {
          try {
            // Try to parse the individual object
            const item = JSON.parse(matchStr);
            if (item.headline || item.title) {
              topics.push({
                headline: item.headline || item.title || "Untitled",
                description: item.description || item.summary || "No description",
                angle: item.angle || item.hook || "Perspective"
              });
            }
          } catch (e) { /* ignore */ }
        });
      }
    } catch (e) {
      console.warn("Stage 2 (Loose Object) parsing failed:", e);
    }
  }

  // STAGE 3: Fallback Text Regex (Last Resort)
  if (topics.length === 0) {
    const blocks = cleanText.split(/(?=\d+\.|Headline:)/i);
    blocks.forEach(block => {
      const headlineMatch = block.match(/(?:HEADLINE|Title)[:\-\s]+(.*?)(?=\n|Description|Angle|$)/i);
      const descMatch = block.match(/(?:DESCRIPTION|Summary)[:\-\s]+(.*?)(?=\n|Angle|Headline|$)/i);
      const angleMatch = block.match(/(?:ANGLE|Hook)[:\-\s]+(.*?)(?=\n|$)/i);

      if (headlineMatch && headlineMatch[1].trim().length > 5) {
        topics.push({
          headline: headlineMatch[1].trim().replace(/^["']|["']$/g, ''),
          description: descMatch ? descMatch[1].trim() : "Generated from analysis",
          angle: angleMatch ? angleMatch[1].trim() : "Key Insight"
        });
      }
    });
  }

  return topics;
};

/**
 * Helper to call generateContent with fallback for 404 (Model Not Found) errors
 */
const generateContentWithFallback = async (params: any) => {
  try {
    // Try Primary Model
    return await ai.models.generateContent({
      ...params,
      model: PRIMARY_MODEL,
      config: {
        ...params.config,
        safetySettings,
        responseMimeType: 'application/json' // Enforce JSON
      }
    });
  } catch (error: any) {
    // If Primary Model is Not Found (404) or failed to fetch (endpoint issue), try Fallback
    const isModelError = error.status === 404 || error.code === 404 ||
      (error.message && (error.message.includes('404') || error.message.includes('Failed to fetch')));

    if (isModelError) {
      console.warn(`Model ${PRIMARY_MODEL} not found, falling back to ${FALLBACK_MODEL}`);
      return await ai.models.generateContent({
        ...params,
        model: FALLBACK_MODEL,
        config: {
          ...params.config,
          safetySettings,
          responseMimeType: 'application/json' // Enforce JSON
        }
      });
    }
    throw error;
  }
};

export const generateTopics = async (
  sources: SourceItem[],
  articleType: ArticleType,
  platform: Platform,
  userPrompt: string
): Promise<Topic[]> => {

  const { parts: sourceParts, hasWebSource } = buildPromptParts(sources);
  const isWeChat = platform === Platform.WECHAT;
  const isDeepAnalysis = articleType === ArticleType.DEEP_ANALYSIS;

  let styleInstruction = "";

  if (isWeChat) {
    if (isDeepAnalysis) {
      styleInstruction = `
        ROLE: Editorial Director for a top Chinese business blog (e.g., 晚点LatePost).
        GOAL: Create 6 deep, "Cognitive Upgrade" (认知升级) topics.
        REQUIREMENTS:
        - **HEADLINE STYLE:** Intellectual but PUNCHY. 
        - **Format:** Use "Main Title: Subtitle" or "Short Statement + Question".
        - **Length:** STRICTLY under 25 Chinese characters. No long-winded academic titles.
        - **Tone:** Calm, profound, but compelling. "The Hidden Truth behind X".
        - Language: Simplified Chinese (zh-CN).
      `;
    } else {
      styleInstruction = `
      ROLE: Editorial Director for a top-tier Chinese tech/business publication.
      GOAL: Generate 6 topics that offer "Cognitive Reframing" (认知重构).
      **HEADLINE FORMULAS (HIGH CTR):**
      1. **The "Short & Shocking"**: "Why [Big Co] failed overnight." (Max 15 chars)
      2. **The "Contrast"**: "[A] is dying, while [B] explodes."
      3. **The "Inside Story"**: "The logic no one told you about [X]."
      **CRITICAL REQUIREMENTS:**
      - **Length:** STRICTLY under 22 Chinese characters. Short = Good.
      - **Style:** Direct, Urgent, Curiosity-Inducing. 
      - **Ban:** No "Analysis of...", "Report on...". Use active verbs.
      - **Language:** Simplified Chinese (zh-CN).
      `;
    }
  } else {
    styleInstruction = `
      ROLE: Thought Leader for ${platform}.
      GOAL: Create 6 professional, insightful topics.
      REQUIREMENTS:
      - Language: English.
    `;
  }

  const userInstructionPart = userPrompt.trim()
    ? `USER PROMPT: The user has provided specific instructions and core requirements: "${userPrompt}". 
       You MUST prioritize these instructions. Use the [Additional Materials] provided below as supporting context and data source to fulfill this prompt.`
    : `USER PROMPT: Analyze the provided [Additional Materials] and generate compelling topic ideas based on the findings.`;

  const contextPrompt = `
    ${styleInstruction}
    ${userInstructionPart}
    
    INSTRUCTION FOR ANALYSIS:
    1. Read the USER PROMPT carefully.
    2. Synthesize information from all [Additional Materials] provided.
    3. Generate 6 unique topics that satisfy the USER PROMPT using the data from the materials.
    CRITICAL OUTPUT INSTRUCTION:
    You must return strictly a JSON Array.
    
    JSON Structure:
    [
      {
        "headline": "The compelling title",
        "description": "The strategic summary",
        "angle": "The unique hook"
      }
    ]
  `;

  try {
    const response = await withRetry(async () => {
      return await generateContentWithFallback({
        contents: {
          role: 'user',
          parts: [...sourceParts, { text: contextPrompt }]
        },
        config: {
          tools: hasWebSource ? [{ googleSearch: {} }] : undefined,
        }
      });
    });

    // Safe access to text
    let text = "";
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      if (candidate.finishReason === 'SAFETY') {
        throw new Error("Content generation blocked due to safety settings.");
      }
      // Access property directly, check if it exists
      if (typeof (response as any).text === 'string') {
        text = (response as any).text;
      } else if (candidate.content && candidate.content.parts && candidate.content.parts[0].text) {
        text = candidate.content.parts[0].text;
      }
    }

    if (text) {
      const topics = parseTopicsFromText(text);
      if (topics.length > 0) return topics;
      console.warn("Raw response that failed parsing:", text);
    }
    throw new Error("No topics generated. The AI model returned an empty or unrecognizable response.");
  } catch (error) {
    console.error("Error generating topics:", error);
    throw error;
  }
};

/**
 * Generates the full article content stream.
 */
export const generateArticleStream = async (
  sources: SourceItem[],
  articleType: ArticleType,
  platform: Platform,
  topic: Topic,
  userPrompt: string
): Promise<AsyncIterable<string>> => {

  const { parts: sourceParts } = buildPromptParts(sources);
  const isWeChat = platform === Platform.WECHAT;

  const systemInstruction = `
    You are an expert writer specialized in creating content for ${platform}.
    Article Type: ${articleType}
    Language: ${isWeChat ? 'Simplified Chinese (zh-CN)' : 'English'}
    
      **OPENING HOOK (Important):**
      - Start the article with one of the following:
          1. **Data Citation:** A relevant statistic or metric.
          2. **Counter-Intuitive Fact:** A statement that challenges conventional thinking.
          3. **Thought-Provoking Question:** A question that engages the reader's curiosity.
      - Goal: Engage the reader naturally within the opening paragraph.
      - Tone: Professional and measured. Avoid sensationalism.

      **RESEARCH & CREDIBILITY:**
      - Use 'googleSearch' to find relevant data, case studies, and expert perspectives.
      - Include credible sources: industry analysts, academic research, or established publications.
      - Verify claims with evidence. Present alternative viewpoints when appropriate.
      
      Platform Rules:
      ${getPlatformFormattingRules(platform, articleType)}
  `;

  const deepAnalysisPrompt = `
      MODE: DEEP RESEARCH & ANALYSIS
      The user wants a comprehensive, analytical piece with journalistic rigor.
      
      KEY GUIDELINES:
      1. **Multi-Perspective:** Present multiple viewpoints. Explore counter-arguments and nuances.
      2. **Evidence-Based:** Support major claims with data, studies, or concrete examples.
      3. **Depth over Width:** Focus on "Why" and "How," not just surface-level description.
      4. **Original Analysis:** Synthesize information into meaningful insights. Avoid mere summarization.
  `;

  const hotTopicPrompt = `
      MODE: TRENDING TOPIC ANALYSIS
      The user needs concise, data-focused content for timely publishing.
      
      TARGET LENGTH: 800-1200 words
      
      WRITING STYLE:
      1. **Concise Sentences:** Keep sentences clear and direct.
      2. **Data Integration:** Include relevant numbers, percentages, and metrics.
      3. **Efficient Pacing:** Get to the point without unnecessary elaboration.
      4. **Strong Opening:** Lead with the most newsworthy element.
      5. **Structured Format:** Use subheadings and lists for clarity.
      
      STRUCTURE:
      - **Opening (1-2 paras):** Present the key development and its significance.
      - **Context (2-3 paras):** Provide necessary background.
      - **Analysis (3-4 paras):** Examine implications and broader context.
      - **Conclusion (1 para):** Summarize key takeaways.
      
      TONE:
      - Professional and informative
      - Tech-literate audience (skip basic explanations)
      - Favor concrete examples over generalizations
      
      Note: This is analytical journalism, not promotional content.
  `;

  const taskPrompt = `
      Task: Write a full piece based on the topic and user prompt below.
      
      USER PROMPT (Core Instructions): "${userPrompt}"
      
      SELECTED TOPIC:
      Headline: "${topic.headline}"
      Description: ${topic.description}
      Angle: ${topic.angle}
      
      ${articleType === ArticleType.DEEP_ANALYSIS ? deepAnalysisPrompt : ''}
      ${articleType === ArticleType.TRENDING ? hotTopicPrompt : ''}

      Format: Clean Markdown.
      
      OUTPUT RULE: 
      - Output ONLY the article content. 
      - Do NOT start with "Here is the article" or any other conversational text. 
      - Do NOT add the author of the article, e.g., "文 | 晚点 LatePost 观察员".
      - Do NOT wrap the content in a markdown code block (triple backticks). Return raw markdown text.
      
      CITATIONS & FOOTNOTES RULE:
      - Use numbered footnotes like [1], [2] in the body text whenever you reference information from the provided [Additional Material #N] materials.
      - **CRITICAL:** Each footnote in the body text MUST be a markdown hyperlink to the original source URL if available (e.g., [[1]](URL)).
      - At the very end of the article, include a "### References" section.
      - Each entry in the References section MUST be a markdown hyperlink if the material has a URL (e.g., [1. Source Title](URL)).
      - If a material does not have a URL (like a PDF or text snippet), just list its name or description.
  `;

  try {
    const stream = await withRetry(async () => {
      try {
        return await ai.models.generateContentStream({
          model: PRIMARY_MODEL,
          contents: {
            role: 'user',
            parts: [...sourceParts, { text: taskPrompt }]
          },
          config: {
            systemInstruction: systemInstruction,
            tools: [{ googleSearch: {} }],
            safetySettings: safetySettings
          }
        });
      } catch (error: any) {
        if (error.status === 404 || error.code === 404 ||
          (error.message && (error.message.includes('404') || error.message.includes('Failed to fetch')))) {
          console.warn(`Stream Model ${PRIMARY_MODEL} not found or unreachable, falling back to ${FALLBACK_MODEL} `);
          return await ai.models.generateContentStream({
            model: FALLBACK_MODEL,
            contents: {
              role: 'user',
              parts: [...sourceParts, { text: taskPrompt }]
            },
            config: {
              systemInstruction: systemInstruction,
              tools: [{ googleSearch: {} }],
              safetySettings: safetySettings
            }
          });
        }
        throw error;
      }
    });

    async function* streamGenerator() {
      const uniqueSources = new Set<string>();

      for await (const chunk of stream) {
        // Safe access to text
        let chunkText = "";
        try {
          chunkText = chunk.text;
        } catch (e) { /* ignore if no text */ }

        if (chunkText) {
          yield chunkText;
        }

        // Collect grounding metadata
        const groundingMetadata = chunk.candidates?.[0]?.groundingMetadata;
        if (groundingMetadata?.groundingChunks) {
          groundingMetadata.groundingChunks.forEach((c: any) => {
            if (c.web?.uri && c.web?.title) {
              const title = c.web.title.replace(/\[|\]/g, '');
              uniqueSources.add(`- [${title}](${c.web.uri})`);
            }
          });
        }
      }

      if (uniqueSources.size > 0) {
        yield `\n\n### Additional Online Research\n${Array.from(uniqueSources).join('\n')} `;
      }
    }

    return streamGenerator();

  } catch (error) {
    console.error("Error generating article:", error);
    throw error;
  }
};

function getPlatformFormattingRules(platform: Platform, articleType: ArticleType): string {
  const isDeep = articleType === ArticleType.DEEP_ANALYSIS;

  const weChatMasterStyle = `
    【角色设定】
你是一位拥有“上帝视角”的资深商业 / 科技观察家（如：晚点LatePost, 36Kr Pro）。
    【核心写作结构】
1. ** 黄金开头 **：场景切入，或者颠覆性数据开场。严禁“大家好”。
2. ** 正文排版 **：拆分为 4 - 6 个深度章节。标题格式："01 核心论点"。
3. ** 深度要求 **：
- 每个章节必须包含至少一个具体案例或数据支撑。
- 必须有宏观（行业 / 历史）与微观（细节 / 人物）的结合。
4. ** 结尾 **：上升高度，提供预测或引发思考的留白。
    【逻辑推进(Narrative Momentum) - 极重要】
    - ** 钩子与桥梁 **：段落之间必须有逻辑强关联，不能是碎片化的信息堆砌。
    - ** 拒绝废话 **：严禁“其次”、“再者”、“总而言之”。用逻辑本身去连接。
`;

  const linkedInDeepStyle = `
# Role
You are an expert LinkedIn Ghostwriter specializing in creating viral "PDF Carousels" for B2B founders and thought leaders. Your writing style is punchy, conversational, and authoritative. You hate "fluff" and corporate jargon.

# Task
Analyze the provided [Video Transcript]. Extract the core value proposition and transform it into a structured, 7-9 slide carousel narrative.

# Rules (CRITICAL)
1. **English Only:** Output must be in perfect, native-sounding US English.
2. **Word Limit:** - Headlines: Max 7 words.
   - Body Text: Max 20 words per slide. (Strictly enforced. Less is more.)
3. **Tone:**
   - Use short sentences.
   - Use active voice.
   - Use "You" phrasing to talk directly to the reader.
4. **Structure:**
   - **Slide 1 (Hook):** A click-baity (but professional) title that stops the scroll. Use high-contrast concepts (e.g., "Stop doing X," "The truth about Y").
   - **Slide 2 (The Agitate):** Define the problem or the common misconception.
   - **Slide 3-6 (The Meat):** One specific actionable tip or insight per slide.
   - **Slide 7 (Summary):** A quick recap list.
   - **Slide 8 (CTA):** A strong Call to Action for engagement.

# Output Format
Return the result strictly as a valid **JSON object** (no markdown, no code blocks) with the following schema:

{
  "theme_color_suggestion": "string (e.g., 'Blue', 'Red', 'Minimalist Black')",
  "slides": [
    {
      "slide_number": 1,
      "type": "cover",
      "big_title": "string (The main hook)",
      "sub_title": "string (Who is this for?)"
    },
    {
      "slide_number": 2,
      "type": "content",
      "header": "string (The Problem / Context)",
      "body": "string (Short explanation)"
    },
    {
      "slide_number": 3,
      "type": "content",
      "header": "string (Point 1 Headline)",
      "body": "string (Point 1 Explanation)"
    },
    ... (continue for main points) ...
    {
      "slide_number": 7,
      "type": "summary",
      "header": "TL;DR",
      "list_items": ["point 1", "point 2", "point 3"]
    },
    {
      "slide_number": 8,
      "type": "cta",
      "header": "Thanks for reading!",
      "body": "string (e.g., 'Follow me for more GTM tips.')"
    }
  ]
}`;

  switch (platform) {
    case Platform.LINKEDIN:
      return isDeep ? linkedInDeepStyle : `
  - Tone: Professional, authoritative, yet personal.
        - Structure: Hook -> Context -> Insight -> Call to Action.
        - Formatting: Short paragraphs, emoji bullets.
      `;
    case Platform.WECHAT:
      return weChatMasterStyle; // WeChat is always deep/high quality in this context
    default:
      return "Standard Markdown with clear headings. Focus on depth and clarity.";
  }
}

/**
 * Generates 3 short LinkedIn post variations.
 */
export const generateShortPosts = async (
  topic: Topic,
  originalArticle: string
): Promise<string> => {
  const prompt = `
    ROLE: Viral LinkedIn Ghostwriter.
    TASK: Turn the following article/topic into 3 distinct short-form LinkedIn posts (under 200 words each).
    
    TOPIC: "${topic.headline}" - ${topic.angle}
    
    SOURCE MATERIAL:
    "${originalArticle.substring(0, 3000)}..."
    
    OUTPUT FORMAT:
    - Provide 3 options.
    - Separate each option with exactly this separator: "---OPTION BREAK---"
    - DO NOT add introductory text (e.g. "Here are the posts").
    - DO NOT use markdown code blocks.
    
    VARIATIONS:
    1. The Contrarian/Polarizing Take (Challenge a common belief)
    2. The Story/Personal Insight (Start with "I used to think..." or a moment in time)
    3. The Analytical/Listicle (Bullet points, data-focused)
    
    Keep them punchy, use line breaks for readability.
  `;

  try {
    const response = await withRetry(async () => {
      // Use standard generation, no JSON enforcement needed
      return await ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: {
          role: 'user',
          parts: [{ text: prompt }]
        },
        config: {
          safetySettings
        }
      });
    });

    let text = "";
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      if (candidate.content && candidate.content.parts && candidate.content.parts[0].text) {
        text = candidate.content.parts[0].text;
      }
    }

    if (text) {
      return text;
    }
    return "Failed to generate short posts.";
  } catch (error) {
    console.error("Error generating short posts:", error);
    throw error;
  }
};

/**
 * Generates a LinkedIn Carousel (JSON) from the article.
 */
export const generateCarousel = async (
  topic: Topic,
  articleContent: string
): Promise<CarouselData> => {
  const prompt = `
    ROLE: LinkedIn Carousel Expert.
    TASK: Convert the provided article into a structured "PDF Carousel" format.
    
    SOURCE ARTICLE:
    "${articleContent.substring(0, 5000)}..."
    
    REQUIREMENTS:
    - 7-10 Slides total.
    - Punchy, minimal text per slide (max 20 words body text).
    - Perfect for visual consumption.
    
    OUTPUT SCHEMA (Strict JSON):
    {
      "theme_color_suggestion": "Blue | Dark | Minimalist",
      "slides": [
        { "slide_number": 1, "type": "cover", "big_title": "...", "sub_title": "..." },
        { "slide_number": 2, "type": "content", "header": "...", "body": "..." },
        ...
        { "slide_number": N, "type": "summary", "header": "Key Takeaways", "list_items": ["...", "..."] },
        { "slide_number": N+1, "type": "cta", "header": "...", "body": "..." }
      ]
    }
  `;

  try {
    const response = await withRetry(async () => {
      return await generateContentWithFallback({
        contents: {
          role: 'user',
          parts: [{ text: prompt }]
        },
        config: {
          // Force JSON response for carousel
          responseMimeType: 'application/json',
          safetySettings
        }
      });
    });

    let text = "";
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      if (candidate.content && candidate.content.parts && candidate.content.parts[0].text) {
        text = candidate.content.parts[0].text;
      }
    }

    if (!text) throw new Error("No content generated for carousel.");

    // Clean markdown if present
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();

    const data = JSON.parse(cleanText) as CarouselData;
    return data;
  } catch (error) {
    console.error("Error generating carousel:", error);
    throw error;
  }
};

/**
 * AI Editor: Edits the article based on a user prompt.
 * Uses Gemini 3 Flash for fast, minor edits.
 */
export const editArticleWithAI = async (
  currentContent: string,
  editPrompt: string
): Promise<string> => {
  const prompt = `
    ROLE: Expert Copy Editor.
    TASK: Edit the provided article based on the SPECIFIC INSTRUCTIONS below.
    
    CURRENT ARTICLE:
    """
    ${currentContent}
    """
    
    SPECIFIC INSTRUCTIONS:
    "${editPrompt}"
    
    RULES:
    1. Preserve the Markdown formatting.
    2. Maintain any existing [n] or [1] style footnotes.
    3. Return ONLY the edited article text. No conversational filler.
    4. Provide the FULL updated article.
  `;

  try {
    const response = await withRetry(async () => {
      try {
        return await ai.models.generateContent({
          model: EDIT_MODEL,
          contents: {
            role: 'user',
            parts: [{ text: prompt }]
          },
          config: {
            safetySettings
          }
        });
      } catch (error: any) {
        if (error.status === 404 || error.code === 404 ||
          (error.message && (error.message.includes('404') || error.message.includes('Failed to fetch')))) {
          console.warn(`Edit Model ${EDIT_MODEL} not found or unreachable, falling back to ${FALLBACK_MODEL}`);
          return await ai.models.generateContent({
            model: FALLBACK_MODEL,
            contents: {
              role: 'user',
              parts: [{ text: prompt }]
            },
            config: {
              safetySettings
            }
          });
        }
        throw error;
      }
    });

    let text = "";
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      if (candidate.content && candidate.content.parts && candidate.content.parts[0].text) {
        text = candidate.content.parts[0].text;
      }
    }

    if (text) {
      // Basic cleaning to ensure no triple backticks wrapper
      return text.replace(/^```markdown\n/, '').replace(/^```\n/, '').replace(/\n```$/, '').trim();
    }
    throw new Error("AI failed to return edited content.");
  } catch (error) {
    console.error("Error editing article with AI:", error);
    throw error;
  }
};

/**
 * Rewrites the article in a specific style.
 */
export const rewriteArticle = async (
  currentContent: string,
  style: RewriteStyle,
  platform: Platform
): Promise<string> => {
  let stylePrompt = "";

  switch (style) {
    case RewriteStyle.LULU:
      stylePrompt = `
        STYLE: "Sharp Social Observer"
        TONE: Insightful, slightly sardonic, direct.
        PERSPECTIVE: Observational.
        KEY ELEMENTS:
        - Focus on human nature and social dynamics behind the topic.
        - Use concise, direct sentences.
        - Be thought-provoking without being inflammatory.
        - Approach business/tech topics through a cultural lens.
      `;
      break;
    case RewriteStyle.LENNY:
      stylePrompt = `
        STYLE: "Structured Product/Growth Consultant"
        TONE: Friendly, practical, authoritative.
        KEY ELEMENTS:
        - Highly Structured: Use clear headings, bullet points, and bold text.
        - Focus on "How-to", "Frameworks", and "Takeaways".
        - Moderate use of emojis for readability (e.g., 💡, 🚀).
        - Start with clear context.
        - End with a summary or key insights.
      `;
      break;
    case RewriteStyle.QBIT:
      stylePrompt = `
        STYLE: "Concise Tech News"
        TONE: Direct, informative, efficient.
        KEY ELEMENTS:
        - Brevity: Short paragraphs, clear pacing.
        - News-Forward: Lead with key developments.
        - Data-Driven: Highlight important numbers and metrics.
        - Structure: "What happened" → "Technical details" → "Implications".
      `;
      break;
    case RewriteStyle.LATEPOST:
      stylePrompt = `
        STYLE: "Deep Narrative Business Journalism"
        TONE: Calm, objective, profound, slightly literary.
        KEY ELEMENTS:
        - Depth: Focus on history, strategy, and the "Big Picture".
        - Narrative: Connect distinct events into a cohesive story.
        - Language: Elegant, precise, avoiding cheap hype.
        - Perspective: Broad "God's eye view" mixed with specific details.
      `;
      break;
      break;
  }

  const isWeChat = platform === Platform.WECHAT;
  const languageInstruction = isWeChat
    ? "LANGUAGE: Simplified Chinese (zh-CN). If the original text is Chinese, KEEP IT CHINESE. Do not translate to English."
    : "LANGUAGE: Keep the same language as the original text.";

  const prompt = `
    ROLE: Expert Editor / Ghostwriter.
    TASK: Rewrite the following article content completely.
    
    TARGET STYLE:
    ${stylePrompt}
    ${languageInstruction}

    CRITICAL INSTRUCTION:
    - **Keep the core arguments, facts, and conclusions exactly the same.**
    - ONLY change the tone, structure, and expression style to match the TARGET STYLE.
    - Do NOT mention the names of any real-world authors or publications (e.g., do not say "in the style of Lenny"). Just embody the style efficiently.
    
    ORIGINAL CONTENT:
    """
    ${currentContent}
    """
    
    OUTPUT:
    Return ONLY the rewritten article content in Markdown format.
  `;

  try {
    const response = await withRetry(async () => {
      return await ai.models.generateContent({
        model: PRIMARY_MODEL, // Use Pro model for style rewriting
        contents: {
          role: 'user',
          parts: [{ text: prompt }]
        },
        config: {
          safetySettings
        }
      });
    });

    let text = "";
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      if (candidate.content && candidate.content.parts && candidate.content.parts[0].text) {
        text = candidate.content.parts[0].text;
      }
    }

    if (text) return text;
    throw new Error("Failed to rewrite article.");

  } catch (error) {
    console.error("Error rewriting article:", error);
    throw error;
  }
}; 