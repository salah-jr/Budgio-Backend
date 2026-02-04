import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Inject,
  forwardRef,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, EntityManager } from '@mikro-orm/postgresql';
import { ReportsService } from '../reports/reports.service';
import { ChatSession } from '../entities/chat-session.entity';
import { ChatMessage, ChatRole } from '../entities/chat-message.entity';
import { User } from '../entities/user.entity';

export interface ProcessedTransactionData {
  type: 'expense' | 'income';
  title: string;
  amount: number;
  currency: string;
  categoryId?: string;
  date: string;
  description?: string;
  merchantName?: string;
  items?: Array<{ name: string; price: number }>;
  error?: string;
  [key: string]: unknown;
}

@Injectable()
export class AiAdvisorService {
  private ai: GoogleGenAI;

  constructor(
    private configService: ConfigService,
    @Inject(forwardRef(() => ReportsService))
    private readonly reportsService: ReportsService,
    private readonly em: EntityManager,
    @InjectRepository(ChatSession)
    private readonly chatSessionRepository: EntityRepository<ChatSession>,
  ) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    this.ai = new GoogleGenAI({ apiKey });
  }

  async getAdvice(text: string): Promise<string> {
    if (!text || text.trim().length === 0) {
      throw new BadRequestException('Text input is required');
    }

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: text,
      config: {
        systemInstruction: `You are a helpful financial advisor assistant for the Maal budgeting application. Your role is to provide practical, actionable financial advice to users.

Guidelines:
- Provide clear, specific, and actionable financial advice
- Use simple language that anyone can understand
- Focus on practical budgeting strategies, savings tips, and expense management
- When discussing investments or complex financial products, always include appropriate disclaimers
- Do not guarantee specific financial returns or outcomes
- Do not provide personalized investment advice without proper disclaimers
- Encourage users to consult with licensed financial advisors for complex financial decisions
- Be encouraging and supportive while maintaining realistic expectations

Constraints:
- Do not make promises about guaranteed returns
- Do not recommend specific stocks, cryptocurrencies, or high-risk investments
- Do not provide tax advice (recommend consulting a tax professional)
- Do not make assumptions about the user's complete financial situation

Response Format:
- Start with a brief acknowledgment of the user's question
- Provide 2-4 actionable tips or strategies
- Keep responses concise but informative (aim for 150-300 words)
- End with an encouraging note

Risk Disclaimer: Always remind users that this is general advice and they should consider their personal circumstances and consult professionals for specific situations.`,
        temperature: 0.7,
        topP: 0.9,
        topK: 40,
      },
    });

    if (!response.text) {
      throw new Error('Failed to generate response from AI');
    }

    return response.text;
  }

  async processImage(
    imageBuffer: Buffer,
    mimeType: string,
    currency: string = 'USD',
    categories: Array<{ id: string; name: string }> = [],
  ): Promise<ProcessedTransactionData> {
    const categoriesList = categories.length
      ? `Available categories (return the ID): ${categories.map((c) => `${c.id}: ${c.name}`).join(', ')}. Try to match the items to one of these category IDs.`
      : '';

    const prompt = `
      Analyze this image. If it is a receipt, extract the following fields and return them as a JSON object:
      - type (string, "expense" or "income", default "expense" for receipts)
      - title (string, merchant/vendor name or main item, default "Unknown")
      - amount (number, total amount, default 0)
      - currency (string, default "${currency}")
      - categoryId (string, the ID of the matching category from the list below, NOT the name)
      - date (ISO string YYYY-MM-DD format. IMPORTANT: Today is ${new Date().toISOString().split('T')[0]}. If a specific date is not visible, you MUST use this date.)
      - description (string, optional description or notes)
      - merchantName (string, merchant/vendor name)
      - items (array of objects with name and price, optional)

      ${categoriesList}

      IMPORTANT: Return the category ID (like "123e4567-e89b-12d3-a456-426614174000"), NOT the category name.

      If it is NOT a receipt, return { "error": "Input is not a valid receipt" }.
      Ensure the response is valid JSON with all required fields.
    `;

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType,
                data: imageBuffer.toString('base64'),
              },
            },
          ],
        },
      ],
    });

    return this.parseJsonResponse(response.text) as ProcessedTransactionData;
  }

  async processAudio(
    audioBuffer: Buffer,
    mimeType: string,
    currency: string = 'USD',
    categories: Array<{ id: string; name: string }> = [],
  ): Promise<ProcessedTransactionData> {
    const categoriesList = categories.length
      ? `Available categories (return the ID): ${categories.map((c) => `${c.id}: ${c.name}`).join(', ')}. Try to match the transaction to one of these category IDs.`
      : '';

    const prompt = `
      Listen to this audio. If it is a financial command or transaction description, extract the following fields and return them as a JSON object:
      - type (string, "expense" or "income", determine from context)
      - title (string, merchant name or brief description of transaction)
      - amount (number, the monetary value, default 0)
      - currency (string, default "${currency}")
      - categoryId (string, the ID of the matching category from the list below, NOT the name)
      - date (ISO string YYYY-MM-DD format. IMPORTANT: Today is ${new Date().toISOString().split('T')[0]}. If a specific date is not mentioned, you MUST use this date.)
      - description (string, optional additional details or notes)
      - merchantName (string, vendor/merchant name if mentioned)

      ${categoriesList}

      IMPORTANT: Return the category ID (like "123e4567-e89b-12d3-a456-426614174000"), NOT the category name.

      Examples:
      - "I spent 50 dollars on groceries" -> type: "expense", title: "Groceries", amount: 50
      - "I received 1000 salary" -> type: "income", title: "Salary", amount: 1000

      If it is NOT a financial command, return { "error": "Input is not a financial command" }.
      Ensure the response is valid JSON with all required fields.
    `;

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType,
                data: audioBuffer.toString('base64'),
              },
            },
          ],
        },
      ],
    });

    return this.parseJsonResponse(response.text) as ProcessedTransactionData;
  }

  async processSms(
    text: string,
    currency: string = 'USD',
    categories: Array<{ id: string; name: string }> = [],
  ): Promise<ProcessedTransactionData> {
    const categoriesList = categories.length
      ? `Available categories (return the ID): ${categories.map((c) => `${c.id}: ${c.name}`).join(', ')}. Try to match the transaction to one of these category IDs.`
      : '';

    const prompt = `
      Analyze this SMS text. If it is a financial transaction notification (bank, credit card, wallet), extract the following fields and return them as a JSON object:
      - type (string, "expense" or "income", determine from context e.g. debited vs credited)
      - title (string, merchant name or brief description of transaction)
      - amount (number, the monetary value, default 0)
      - currency (string, default "${currency}" or extract from text)
      - categoryId (string, the ID of the matching category from the list below, NOT the name)
      - date (ISO string YYYY-MM-DD format. IMPORTANT: Today is ${new Date().toISOString().split('T')[0]}. If a specific date is not in the text, you MUST use this date.)
      - description (string, optional additional details or notes, put the original SMS text here)
      - merchantName (string, vendor/merchant name if mentioned)

      ${categoriesList}

      IMPORTANT: Return the category ID (like "123e4567-e89b-12d3-a456-426614174000"), NOT the category name.

      Examples:
      - "Acct XX1234 Debited USD 50.00 at WALMART on 01-Jan. Avl Bal USD 500." -> type: "expense", title: "WALMART", amount: 50, currency: "USD"
      - "Acct XX1234 Credited USD 1000.00 Salary." -> type: "income", title: "Salary", amount: 1000, currency: "USD"

      If it is NOT a financial command/notification, return { "error": "Input is not a financial notification" }.
      Ensure the response is valid JSON with all required fields.
    `;

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }, { text: `SMS Text: "${text}"` }],
        },
      ],
    });

    return this.parseJsonResponse(response.text) as ProcessedTransactionData;
  }

  async chat(
    userId: string,
    message: string,
    sessionId?: string,
  ): Promise<{
    stream: AsyncGenerator<any, void, unknown>;
    sessionId: string;
  }> {
    let session: ChatSession | null;
    let currentUser: User;

    if (sessionId) {
      session = await this.chatSessionRepository.findOne(
        {
          id: sessionId,
          user: { id: userId },
        },
        { populate: ['messages', 'user'] },
      );
      if (!session) {
        throw new NotFoundException('Chat session not found');
      }
      currentUser = session.user;
    } else {
      const user = await this.em.findOne(User, { id: userId });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      currentUser = user;
      session = new ChatSession(user);
      this.em.persist(session);
    }

    const userMessage = new ChatMessage(session, ChatRole.USER, message);
    this.em.persist(userMessage);
    await this.em.flush();

    if (message.toLowerCase().startsWith('dev:')) {
      const mockResponse = `This is a simulated streaming response for development purposes. 
      It helps us test the UI without consuming AI credits. 
      Here is a list of points:
      1. Point one
      2. Point two
      3. Point three
      End of simulated response.`;

      const chunkGenerator = async function* () {
        const words = mockResponse.split(' ');
        for (const word of words) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          yield { text: word + ' ' };
        }
      };

      return { stream: chunkGenerator(), sessionId: session.id };
    }

    const report = await this.reportsService.getReport(userId);
    const currency = currentUser.defaultCurrency;

    const context = `
      Current Financial Context (Month: ${report.month.toLocaleString('default', { month: 'long', year: 'numeric' })}):
      - Currency: ${currency}
      - Total Income: ${report.totalIncome} ${currency}
      - Total Spent: ${report.totalSpent} ${currency}
      - Spending Budget: ${report.spendingBudget} ${currency}
      - Unallocated Cash: ${report.unallocatedCash} ${currency}
      - Category Breakdown: ${JSON.stringify(report.categoryBreakdown)}
    `;

    const history = session.messages
      .getItems()
      .slice(-10)
      .map((m) => ({
        role: m.role,
        parts: [{ text: m.content }],
      }));

    const result = await this.ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [{ text: `System Context: ${context}` }] },
        ...history,
        { role: 'user', parts: [{ text: message }] },
      ],
      config: {
        systemInstruction: `You are a helpful financial advisor assistant for the Maal budgeting application. Your role is to provide practical, actionable financial advice to users.
The user's currency is ${currency}. Always use this currency symbol or code when mentioning monetary values.

Guidelines:
- Provide clear, specific, and actionable financial advice
- Use simple language that anyone can understand
- Focus on practical budgeting strategies, savings tips, and expense management
- When discussing investments or complex financial products, always include appropriate disclaimers
- Do not guarantee specific financial returns or outcomes
- Do not provide personalized investment advice without proper disclaimers
- Encourage users to consult with licensed financial advisors for complex financial decisions
- Be encouraging and supportive while maintaining realistic expectations

Constraints:
- Do not make promises about guaranteed returns
- Do not recommend specific stocks, cryptocurrencies, or high-risk investments
- Do not provide tax advice (recommend consulting a tax professional)
- Do not make assumptions about the user's complete financial situation

Response Format:
- Start with a brief acknowledgment of the user's question
- Provide 2-4 actionable tips or strategies
- Keep responses concise but informative (aim for 150-300 words)
- End with an encouraging note

Risk Disclaimer: Always remind users that this is general advice and they should consider their personal circumstances and consult professionals for specific situations.`,
      },
    });

    const stream =
      'stream' in result
        ? (result as { stream: AsyncGenerator<any, void, unknown> }).stream
        : (result as AsyncGenerator<any, void, unknown>);

    return { stream, sessionId: session.id };
  }

  async saveAiResponse(sessionId: string, content: string) {
    const session = await this.chatSessionRepository.findOne(sessionId);
    if (session) {
      const message = new ChatMessage(session, ChatRole.ASSISTANT, content);
      await this.em.persistAndFlush(message);
    }
  }

  async getChatSessions(userId: string) {
    const sessions = await this.chatSessionRepository.find(
      { user: { id: userId } },
      {
        populate: ['messages'],
        orderBy: { updatedAt: 'DESC' },
      },
    );

    return sessions.map((session) => ({
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      messageCount: session.messages.length,
      lastMessage:
        session.messages.length > 0
          ? session.messages[session.messages.length - 1].content.substring(
            0,
            100,
          )
          : null,
    }));
  }

  async getChatSession(sessionId: string, userId: string) {
    const session = await this.chatSessionRepository.findOne(
      {
        id: sessionId,
        user: { id: userId },
      },
      { populate: ['messages'] },
    );

    if (!session) {
      throw new NotFoundException('Chat session not found');
    }

    return {
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      messages: session.messages.getItems().map((msg) => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        createdAt: msg.createdAt,
      })),
    };
  }

  async updateChatSessionTitle(
    sessionId: string,
    userId: string,
    title: string,
  ) {
    const session = await this.chatSessionRepository.findOne({
      id: sessionId,
      user: { id: userId },
    });

    if (!session) {
      throw new NotFoundException('Chat session not found');
    }

    session.title = title;
    await this.em.persistAndFlush(session);

    return { id: session.id, title: session.title };
  }

  async deleteChatSession(sessionId: string, userId: string) {
    const session = await this.chatSessionRepository.findOne({
      id: sessionId,
      user: { id: userId },
    });

    if (!session) {
      throw new NotFoundException('Chat session not found');
    }

    await this.em.removeAndFlush(session);

    return { success: true };
  }

  async generateSessionTitle(sessionId: string): Promise<string> {
    const session = await this.chatSessionRepository.findOne(sessionId, {
      populate: ['messages'],
    });

    if (!session || session.messages.length === 0) {
      return 'New Chat';
    }

    const firstUserMessage = session.messages
      .getItems()
      .find((msg) => msg.role === ChatRole.USER);

    if (!firstUserMessage) {
      return 'New Chat';
    }

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Generate a short, concise title (3-6 words max) for a chat conversation that starts with this message: "${firstUserMessage.content}". Return ONLY the title, nothing else.`,
        config: {
          temperature: 0.7,
          topP: 0.9,
          topK: 40,
        },
      });

      const title = response.text?.trim() || 'New Chat';
      session.title = title.substring(0, 50);
      await this.em.persistAndFlush(session);

      return session.title;
    } catch {
      return 'New Chat';
    }
  }

  private readonly logger = new Logger(AiAdvisorService.name);

  async suggestCategory(
    title: string,
    categories: Array<{ id: string; name: string }>,
  ): Promise<{ categoryId: string | null }> {
    if (!title || title.trim().length === 0 || categories.length === 0) {
      this.logger.warn('suggestCategory: Missing title or categories');
      return { categoryId: null };
    }

    const categoriesList = categories
      .map((c) => `${c.id}: ${c.name}`)
      .join(', ');

    const prompt = `Given this transaction title: "${title}"
And these available categories: ${categoriesList}

Return ONLY the category ID that best matches this transaction. If no category is a good match, return the ID of a general/other category, or the closest match.
Return ONLY the UUID, nothing else. No explanation, no quotes, just the raw UUID.`;

    try {
      this.logger.log(`Suggesting category for: "${title}" with ${categories.length} categories`);

      const response = await this.ai.models.generateContent({
        model: 'gemini-1.5-flash',
        contents: prompt,
        config: {
          temperature: 0.1,
          topK: 1,
        },
      });

      const text = response.text?.trim() || '';
      this.logger.log(`AI Response: "${text}"`);

      const uuidMatch = text.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i);
      const categoryId = uuidMatch ? uuidMatch[0] : null;

      if (categoryId && categories.some((c) => c.id === categoryId)) {
        return { categoryId };
      }

      this.logger.warn(`AI returned invalid or unmatched category ID: ${categoryId}`);
      return { categoryId: null };
    } catch (error) {
      this.logger.error('Failed to suggest category', error);
      return { categoryId: null };
    }
  }

  private parseJsonResponse(text?: string): any {
    if (!text) {
      throw new Error('Failed to generate response from AI');
    }

    try {
      const cleanText = text
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();
      return JSON.parse(cleanText);
    } catch {
      throw new Error('AI response was not valid JSON');
    }
  }
}
