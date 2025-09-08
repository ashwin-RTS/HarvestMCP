import OpenAI from "openai";

export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface OpenAIService {
  processNaturalLanguageTimeEntry(
    description: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    project_name: string;
    task_name: string;
    hours_per_day: number;
    notes: string;
    dates: string[];
    isMultiDay: boolean;
  }>;

  processDeleteRequest(
    description: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    action: "delete";
    criteria: {
      project_name?: string;
      task_name?: string;
      date?: string;
      hours?: number;
      notes_contains?: string;
      entry_id?: string;
    };
  } | null>;

  intelligentToolRouter(
    question: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    tool: string;
    parameters: any;
    dateRange?: { fromDate: string; toDate: string };
  }>;

  summarizeTimeEntries(entries: any[]): Promise<string>;

  generateTimeReport(data: any): Promise<string>;
}

export class RealOpenAIService implements OpenAIService {
  private client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({
      apiKey: apiKey,
    });
  }

  private buildConversationMessages(
    currentPrompt: string,
    conversationHistory?: ConversationMessage[]
  ): Array<{ role: "user" | "assistant"; content: string }> {
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [];

    // Add conversation history if provided
    if (conversationHistory && conversationHistory.length > 0) {
      for (const msg of conversationHistory) {
        messages.push({
          role: msg.role,
          content: msg.content,
        });
      }
    }

    // Add current prompt
    messages.push({
      role: "user",
      content: currentPrompt,
    });

    return messages;
  }

  async processNaturalLanguageTimeEntry(
    description: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    project_name: string;
    task_name: string;
    hours_per_day: number;
    notes: string;
    dates: string[];
    isMultiDay: boolean;
  }> {
    console.log(`🤖 Processing natural language time entry: ${description}`);

    // Step 1: Extract dates using AI (first AI call)
    const dates = await this.extractDatesWithAI(description);
    console.log(`📅 AI extracted dates: ${dates}`);

    // Step 2: Extract time entry info using AI (second AI call)
    const timeEntryInfo = await this.extractTimeEntryInfoWithAI(description);
    console.log(`📋 AI extracted time entry info:`, timeEntryInfo);

    return {
      project_name: timeEntryInfo.project_name,
      task_name: timeEntryInfo.task_name,
      hours_per_day: timeEntryInfo.hours_per_day,
      notes: timeEntryInfo.notes || `${description} (created via AI assistant)`,
      dates: dates,
      isMultiDay: dates.length > 1,
    };
  }

  private async extractDatesWithAI(description: string): Promise<string[]> {
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];
    const currentDayName = new Date().toLocaleDateString("en-US", {
      weekday: "long",
    });

    // Calculate key reference dates
    const currentWeekMonday = this.getWeekdayInWeek(1, 0); // This week's Monday
    const lastWeekMonday = this.getWeekdayInWeek(1, -1); // Last week's Monday
    const thisThursday = this.getWeekdayInWeek(4, 0); // This week's Thursday
    const lastMonday = this.getLastOccurrenceOfWeekday(1); // Most recent Monday

    const prompt = `Today is ${today} (${currentDayName}). 

Extract ALL dates mentioned in this text and return them as YYYY-MM-DD format.

Text: "${description}"

CRITICAL DATE RULES:
- "yesterday" = ${yesterday}
- "today" = ${today}
- "last Monday" = ${lastMonday} (most recent Monday before today)
- "last week's Monday" = ${lastWeekMonday} (Monday of last week specifically)
- "this Monday" = ${currentWeekMonday} (Monday of current week)
- "this Thursday" = ${thisThursday} (Thursday of current week)
- "Monday to Thursday" = all days from Monday to Thursday inclusive
- "next Friday" = Friday of next week

Examples:
- "last Monday, this Thursday and yesterday" → ["${lastMonday}", "${thisThursday}", "${yesterday}"]
- "last week's Monday and today" → ["${lastWeekMonday}", "${today}"]
- "Monday to Wednesday" → [multiple consecutive dates]

Return ONLY a JSON array of date strings in YYYY-MM-DD format:
["2025-08-25", "2025-08-26"]

If no dates are mentioned, return: ["${today}"]`;

    const response = await this.client.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from OpenAI for date extraction");
    }

    try {
      const dates = JSON.parse(content);
      if (!Array.isArray(dates) || dates.length === 0) {
        throw new Error("Invalid date array from AI");
      }
      return dates;
    } catch (error) {
      console.error("Failed to parse AI date response:", content);
      // Fallback to today
      return [today];
    }
  }

  private async extractTimeEntryInfoWithAI(description: string): Promise<{
    project_name: string;
    task_name: string;
    hours_per_day: number;
    notes: string;
  }> {
    const prompt = `Extract time tracking information from this description:

"${description}"

Return JSON with these fields:
{
  "project_name": "exact project name mentioned",
  "task_name": "appropriate task name (use 'Development - AI' for AI work, 'Development - General' for general dev work, 'Meeting' for meetings, 'Research' for research tasks)",
  "hours_per_day": number,
  "notes": "brief description of the work"
}

Important: 
- hours_per_day should be the number of hours PER DAY, not total hours
- If "10 hours from Monday to Thursday" means 10 hours each day (not 10 total)
- If "5 hours total across 3 days" then hours_per_day would be 1.67

Common project mappings:
- "AI POC" → "AI POC"
- "AI development" → "AI POC" 
- "backend work" → "Backend Development"
- "frontend work" → "Frontend Development"
- "meeting" → "Internal - Meeting"`;

    const response = await this.client.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from OpenAI for time entry extraction");
    }

    try {
      const parsed = JSON.parse(content);

      // Validate required fields
      if (!parsed.project_name || !parsed.task_name || !parsed.hours_per_day) {
        throw new Error("Missing required fields in AI response");
      }

      return parsed;
    } catch (error) {
      console.error("Failed to parse AI time entry response:", content);
      throw new Error(`Invalid response from AI: ${content}`);
    }
  }

  async summarizeTimeEntries(entries: any[]): Promise<string> {
    const entriesText = entries
      .map(
        (entry) =>
          `${entry.project.name} - ${entry.task.name}: ${entry.hours}h - ${entry.notes}`
      )
      .join("\n");

    const prompt = `
Analyze these time entries and provide a helpful summary:

${entriesText}

Provide insights about:
- Total hours and productivity patterns
- Main focus areas and projects
- Suggestions for time optimization
- Overall work balance

Keep it concise but insightful.
`;

    const response = await this.client.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    });

    return (
      response.choices[0]?.message?.content || "Unable to generate summary"
    );
  }

  async generateTimeReport(data: any): Promise<string> {
    const prompt = `
Analyze this time tracking data and answer the user's question: "${
      data.question
    }"

Time Data Summary:
- Period: ${data.dateRange}
- Total Hours: ${data.totalHours}h
- Total Entries: ${data.totalEntries}

Project Breakdown:
${Object.entries(data.projectSummary)
  .sort(([, a], [, b]) => (b as number) - (a as number))
  .map(([project, hours]) => `- ${project}: ${hours}h`)
  .join("\n")}

Task Breakdown:
${Object.entries(data.taskSummary)
  .sort(([, a], [, b]) => (b as number) - (a as number))
  .slice(0, 10)
  .map(([task, hours]) => `- ${task}: ${hours}h`)
  .join("\n")}

Daily Breakdown:
${Object.entries(data.dailySummary)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([date, hours]) => `- ${date}: ${hours}h`)
  .join("\n")}

Please provide a clear, data-driven answer to the question. Include specific numbers and insights about productivity patterns, focus areas, and any recommendations.
`;

    const response = await this.client.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    });

    return response.choices[0]?.message?.content || "Unable to generate report";
  }

  async processDeleteRequest(
    description: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    action: "delete";
    criteria: {
      project_name?: string;
      task_name?: string;
      date?: string;
      hours?: number;
      notes_contains?: string;
    };
  } | null> {
    // Build context from conversation history for better delete targeting
    let conversationContext = "";
    if (conversationHistory && conversationHistory.length > 0) {
      const recentEntries = conversationHistory
        .filter(
          (msg) =>
            msg.role === "assistant" &&
            msg.content.includes("Successfully created entry")
        )
        .slice(-3); // Last 3 assistant messages with successful entries

      if (recentEntries.length > 0) {
        conversationContext = `\n\nCONVERSATION CONTEXT - Recent time entries created:
${recentEntries.map((msg) => msg.content).join("\n")}`;
      }
    }

    const prompt = `
Analyze this user request to determine if they want to DELETE a time entry:

"${description}"

${conversationContext}

If this is a DELETE request, extract the criteria to identify which time entries to delete.
If this is NOT a delete request, return exactly: null

IMPORTANT: Return ONLY valid JSON, no explanation.

Delete keywords: delete, remove, undo, cancel, erase, clear, get rid of
Context clues: "these entries", "just logged", "recent entries", "last entry"

SPECIAL HANDLING FOR CONTEXTUAL REFERENCES:
- If user says "delete these entries", "delete them", "remove these", etc. AND there's conversation context showing recent entries were created, extract the project name, dates, and HOURS from the context
- If user references "just created", "recently added", "these entries" - use the conversation context to identify what was created
- IMPORTANT: Extract the hours_per_day from the context to ensure precise matching

For delete requests, return:
{
  "action": "delete",
  "criteria": {
    "project_name": "AI POC",
    "date": ["2025-08-25", "2025-08-27", "2025-08-28"],
    "hours": 3
  }
}

For non-delete requests, return exactly: null

Examples:
"delete these entries" (with context showing AI POC entries created on multiple dates with 3 hours each) → {"action": "delete", "criteria": {"project_name": "AI POC", "date": ["2025-08-25", "2025-08-27", "2025-08-28"], "hours": 3}}
"remove AI POC entries from today" → {"action": "delete", "criteria": {"project_name": "AI POC", "date": "2025-08-28"}}
"delete Monday's 2 hour entry" → {"action": "delete", "criteria": {"date": "Monday", "hours": 2}}
"log 5 hours" → null
`;

    try {
      const messages = this.buildConversationMessages(
        prompt,
        conversationHistory
      );

      const response = await this.client.chat.completions.create({
        model: "gpt-4",
        messages: messages,
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (!content || content.trim().toLowerCase() === "null") {
        return null;
      }

      try {
        return JSON.parse(content);
      } catch (parseError) {
        console.error("Failed to parse delete response as JSON:", content);
        return null;
      }
    } catch (error) {
      console.error("Error processing delete request:", error);
      return null;
    }
  }

  async intelligentToolRouter(
    question: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    tool: string;
    parameters: any;
    dateRange?: { fromDate: string; toDate: string };
  }> {
    const prompt = `
You are an intelligent tool router for a time tracking system. 

Reference examples from natural-language-commands.md for comprehensive command patterns.

CRITICAL: Pay close attention to QUESTION WORDS vs ACTION WORDS:

QUESTION WORDS (use ask_time_question):
- What, Which, How many, How much, Show me, Tell me, Who, When, Where
- Examples: "What project...", "Which task...", "How many hours...", "Show me my..."

ACTION WORDS (use log_time_natural or delete_time_natural):
- Log, Add, Record, Create, Delete, Remove, Update
- Examples: "Log 2 hours...", "Add time...", "Delete the entry..."

Available tools:
- ask_time_question: For QUESTIONS about time tracking data, patterns, summaries (starts with What/Which/How/Show/Tell)
- log_time_natural: For LOGGING new time entries (starts with Log/Add/Record)
- delete_time_natural: For DELETING time entries (starts with Delete/Remove)
- get_timesheet: For getting raw timesheet data
- list_projects: For listing available projects

User input: "${question}"

ANALYSIS - Use this exact logic:
1. Contains "add" OR "log" OR "record" OR "worked" OR contains numbers + "hours" → use log_time_natural
2. Contains "delete" OR "remove" → use delete_time_natural  
3. Starts with "what" OR "which" OR "how" OR "show" OR "when" → use ask_time_question
4. Default for unclear cases → use ask_time_question

Return ONLY valid JSON:
{
  "tool": "log_time_natural",
  "parameters": {"description": "exact user input"}
}

OR 

{
  "tool": "ask_time_question", 
  "parameters": {"question": "exact user input"}
}

Examples:
- "add 10 hours to AI POC last Monday" → {"tool": "log_time_natural", "parameters": {"description": "add 10 hours to AI POC last Monday"}}
- "What project did I work on most?" → {"tool": "ask_time_question", "parameters": {"question": "What project did I work on most?"}}
- "worked 5 hours on backend" → {"tool": "log_time_natural", "parameters": {"description": "worked 5 hours on backend"}}
`;

    try {
      const messages = this.buildConversationMessages(
        prompt,
        conversationHistory
      );

      const response = await this.client.chat.completions.create({
        model: "gpt-4",
        messages: messages,
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      const parsed = JSON.parse(content);
      return parsed;
    } catch (error) {
      console.error("Error in intelligent tool router:", error);

      // Better fallback logic based on keywords
      const lowerQuestion = question.toLowerCase();
      if (
        lowerQuestion.includes("add") ||
        lowerQuestion.includes("log") ||
        lowerQuestion.includes("record") ||
        lowerQuestion.includes("worked") ||
        /\d+\s*hours?/.test(lowerQuestion)
      ) {
        return {
          tool: "log_time_natural",
          parameters: { description: question },
        };
      } else {
        return {
          tool: "ask_time_question",
          parameters: { question },
        };
      }
    }
  }

  // Helper methods for date calculations
  private getWeekdayInWeek(weekday: number, weekOffset: number): string {
    // weekday: 0=Sunday, 1=Monday, ..., 6=Saturday
    // weekOffset: 0=current week, -1=last week, 1=next week
    const today = new Date();
    const currentWeekday = today.getDay();

    // Calculate days to the target weekday in the specified week
    let daysToTarget = weekday - currentWeekday + weekOffset * 7;

    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + daysToTarget);

    return targetDate.toISOString().split("T")[0];
  }

  private getLastOccurrenceOfWeekday(weekday: number): string {
    // Get the most recent occurrence of a weekday (before today)
    const today = new Date();
    const currentWeekday = today.getDay();

    let daysBack = currentWeekday - weekday;
    if (daysBack <= 0) {
      daysBack += 7; // Go back to previous week
    }

    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() - daysBack);

    return targetDate.toISOString().split("T")[0];
  }
}

export function createOpenAIService(): OpenAIService {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.error("❌ OPENAI_API_KEY environment variable is required");
    throw new Error("OPENAI_API_KEY environment variable is required");
  }

  console.log("🤖 Using Real OpenAI Service (Mock service removed)");
  return new RealOpenAIService(apiKey);
}
