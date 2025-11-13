import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";

@Injectable()
export class AiService {
	private openai: OpenAI;

	constructor(private configService: ConfigService) {
		this.openai = new OpenAI({
			apiKey: this.configService.get<string>("OPENAI_API_KEY"),
		});
	}

	async getCompletion(prompt: string): Promise<string> {
		try {
			const completion = await this.openai.chat.completions.create({
				messages: [{ role: "user", content: prompt }],
				model: "gpt-3.5-turbo",
			});

			return completion.choices[0].message.content || "";
		} catch (error) {
			console.error("Error getting completion from OpenAI:", error);
			throw error;
		}
	}
}
