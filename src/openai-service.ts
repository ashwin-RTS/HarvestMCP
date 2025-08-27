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
    hours: number;
    notes: string;
    date?: string;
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

export class MockOpenAIService implements OpenAIService {
  async processNaturalLanguageTimeEntry(
    description: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    project_name: string;
    task_name: string;
    hours: number;
    notes: string;
    date?: string;
  }> {
    console.log("Using mock OpenAI service for processing:", description);
    if (conversationHistory && conversationHistory.length > 0) {
      console.log("Mock service ignoring conversation history for now");
    }

    // Simple parsing logic that returns exact Harvest task names
    const lowerDesc = description.toLowerCase();

    // Determine task type based on keywords using exact Harvest task names
    let task_name = "Development - Back-End"; // default
    if (
      lowerDesc.includes("ai") ||
      lowerDesc.includes("ml") ||
      lowerDesc.includes("machine learning")
    ) {
      task_name = "Development - AI";
    } else if (
      lowerDesc.includes("frontend") ||
      lowerDesc.includes("front-end") ||
      lowerDesc.includes("ui") ||
      lowerDesc.includes("interface")
    ) {
      task_name = "Development - Front-End";
    } else if (
      lowerDesc.includes("backend") ||
      lowerDesc.includes("back-end") ||
      lowerDesc.includes("api") ||
      lowerDesc.includes("server")
    ) {
      task_name = "Development - Back-End";
    } else if (
      lowerDesc.includes("devops") ||
      lowerDesc.includes("deploy") ||
      lowerDesc.includes("infrastructure") ||
      lowerDesc.includes("infra")
    ) {
      task_name = "DevOps";
    } else if (
      lowerDesc.includes("test") ||
      lowerDesc.includes("qa") ||
      lowerDesc.includes("uat")
    ) {
      task_name = "QA Testing & UAT";
    } else if (
      lowerDesc.includes("research") ||
      lowerDesc.includes("analysis") ||
      lowerDesc.includes("analyze")
    ) {
      task_name = "Research & Analysis";
    } else if (
      lowerDesc.includes("documentation") ||
      lowerDesc.includes("requirement") ||
      lowerDesc.includes("spec")
    ) {
      task_name = "Requirements Gathering & Documentation";
    } else if (
      lowerDesc.includes("management") ||
      lowerDesc.includes("scrum") ||
      lowerDesc.includes("meeting")
    ) {
      task_name = "Project Management / Scrum";
    }

    // Extract hours
    const hoursMatch = description.match(
      /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h\b)/i
    );
    const hours = hoursMatch ? parseFloat(hoursMatch[1]) : 1;

    // Extract project name
    let project_name = "AI POC"; // default
    if (lowerDesc.includes("sales agent") || lowerDesc.includes("sales")) {
      project_name = "Sales Agent";
    } else if (
      lowerDesc.includes("open ended") ||
      lowerDesc.includes("question")
    ) {
      project_name = "Open Ended Question";
    }

    // Extract date
    let date: string | undefined = undefined;
    if (lowerDesc.includes("yesterday")) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      date = yesterday.toISOString().split("T")[0];
    } else if (lowerDesc.includes("today")) {
      date = new Date().toISOString().split("T")[0];
    }

    return {
      project_name,
      task_name,
      hours,
      notes: description
        .replace(/\d+(?:\.\d+)?\s*(?:hours?|hrs?|h\b)/i, "")
        .trim(),
      date,
    };
  }

  async summarizeTimeEntries(entries: any[]): Promise<string> {
    console.log("🤖 [MOCK] Summarizing time entries...");

    const totalHours = entries.reduce((sum, entry) => sum + entry.hours, 0);
    const projects = [...new Set(entries.map((entry) => entry.project.name))];

    return `📊 **AI Summary**: You worked ${totalHours} hours across ${
      projects.length
    } projects this period. Main focus areas were ${projects
      .slice(0, 2)
      .join(" and ")}. ${
      entries.length > 5 ? "High productivity day!" : "Steady progress made."
    }`;
  }

  async generateTimeReport(data: any): Promise<string> {
    console.log("🤖 [MOCK] Generating AI time report...");

    const projectSummary = data.projectSummary || {};
    const topProject = Object.entries(projectSummary).sort(
      ([, a], [, b]) => (b as number) - (a as number)
    )[0];

    const question = data.question?.toLowerCase() || "";

    if (question.includes("most time") && question.includes("project")) {
      return `🎯 **Answer**: Based on your time tracking data for ${
        data.dateRange
      }, you spent the most time on **${topProject[0]}** with **${
        topProject[1]
      } hours**.

📊 **Project Breakdown**:
${Object.entries(projectSummary)
  .sort(([, a], [, b]) => (b as number) - (a as number))
  .slice(0, 3)
  .map(([project, hours], index) => `${index + 1}. ${project}: ${hours}h`)
  .join("\n")}

💡 **Insights**: This represents ${Math.round(
        ((topProject[1] as number) / data.totalHours) * 100
      )}% of your total ${
        data.totalHours
      } hours during this period. You had strong focus on ${
        topProject[0]
      } with consistent daily engagement.`;
    }

    return `🎯 **AI Insights**: Based on your time tracking patterns for ${
      data.dateRange
    }, you worked ${data.totalHours} hours across ${
      Object.keys(projectSummary).length
    } projects. Your primary focus was on ${topProject[0]} (${
      topProject[1]
    }h). Consider maintaining this focus while balancing other project commitments.`;
  }

  private extractProjectName(description: string): string {
    // Mock extraction logic
    const projectKeywords = [
      "AI POC",
      "Open Ended",
      "Sales Agent",
      "Web Development",
      "Backend",
      "Frontend",
    ];
    const found = projectKeywords.find((keyword) =>
      description.toLowerCase().includes(keyword.toLowerCase())
    );
    return found || "Open Ended Question";
  }

  private extractTaskName(description: string): string {
    // Mock extraction logic based on actual Harvest task names
    if (
      description.toLowerCase().includes("ai") ||
      description.toLowerCase().includes("artificial")
    ) {
      return "Development - AI";
    }
    if (
      description.toLowerCase().includes("backend") ||
      description.toLowerCase().includes("back-end") ||
      description.toLowerCase().includes("api")
    ) {
      return "Development - Back-End";
    }
    if (
      description.toLowerCase().includes("frontend") ||
      description.toLowerCase().includes("front-end") ||
      description.toLowerCase().includes("ui")
    ) {
      return "Development - Front-End";
    }
    if (
      description.toLowerCase().includes("devops") ||
      description.toLowerCase().includes("infrastructure")
    ) {
      return "DevOps";
    }
    if (
      description.toLowerCase().includes("project management") ||
      description.toLowerCase().includes("scrum") ||
      description.toLowerCase().includes("standup")
    ) {
      return "Project Management / Scrum";
    }
    if (
      description.toLowerCase().includes("testing") ||
      description.toLowerCase().includes("qa") ||
      description.toLowerCase().includes("uat")
    ) {
      return "QA Testing & UAT";
    }
    if (
      description.toLowerCase().includes("research") ||
      description.toLowerCase().includes("analysis")
    ) {
      return "Research & Analysis";
    }
    if (
      description.toLowerCase().includes("requirements") ||
      description.toLowerCase().includes("documentation")
    ) {
      return "Requirements Gathering & Documentation";
    }
    return "Development - AI"; // Default fallback
  }

  private extractHours(description: string): number {
    // Extract hours from description
    const hourMatches = description.match(
      /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)/i
    );
    if (hourMatches) {
      return parseFloat(hourMatches[1]);
    }

    // Default to 1 hour if not specified
    return 1.0;
  }

  private extractNotes(description: string): string {
    // Clean up the description to create notes
    let notes = description
      .replace(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)/gi, "")
      .replace(/\b(?:log|logged|track|worked on|spent time on)\b/gi, "")
      .trim();

    if (notes.length < 10) {
      notes = `Worked on ${notes || "project tasks"}`;
    }

    return notes;
  }

  private extractDate(description: string): string | undefined {
    // Look for date patterns
    const datePatterns = [
      /(\d{4}-\d{2}-\d{2})/, // YYYY-MM-DD
      /\b(yesterday|today|tomorrow)\b/i,
    ];

    for (const pattern of datePatterns) {
      const match = description.match(pattern);
      if (match) {
        if (match[1] === "yesterday") {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          return yesterday.toISOString().split("T")[0];
        }
        if (match[1] === "tomorrow") {
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          return tomorrow.toISOString().split("T")[0];
        }
        if (match[1] === "today") {
          return new Date().toISOString().split("T")[0];
        }
        return match[1]; // Direct date match
      }
    }

    return undefined; // Default to today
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
      entry_id?: string;
    };
  } | null> {
    console.log(
      "Using mock OpenAI service for delete processing:",
      description
    );
    if (conversationHistory && conversationHistory.length > 0) {
      console.log("Mock service ignoring conversation history for now");
    }

    const lowerDesc = description.toLowerCase();

    // Check if this is actually a delete request
    if (
      !lowerDesc.includes("delete") &&
      !lowerDesc.includes("remove") &&
      !lowerDesc.includes("undo")
    ) {
      return null;
    }

    const criteria: any = {};

    // Extract project name
    if (lowerDesc.includes("ai poc") || lowerDesc.includes("ai")) {
      criteria.project_name = "AI POC";
    } else if (
      lowerDesc.includes("sales agent") ||
      lowerDesc.includes("sales")
    ) {
      criteria.project_name = "Sales Agent";
    } else if (
      lowerDesc.includes("open ended") ||
      lowerDesc.includes("question")
    ) {
      criteria.project_name = "Open Ended Question";
    }

    // Extract hours
    const hoursMatch = description.match(
      /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h\b)/i
    );
    if (hoursMatch) {
      criteria.hours = parseFloat(hoursMatch[1]);
    }

    // Extract date
    if (lowerDesc.includes("today")) {
      criteria.date = new Date().toISOString().split("T")[0];
    } else if (lowerDesc.includes("yesterday")) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      criteria.date = yesterday.toISOString().split("T")[0];
    }

    // Extract task keywords for notes search
    if (lowerDesc.includes("backend") || lowerDesc.includes("back-end")) {
      criteria.notes_contains = "backend";
    } else if (
      lowerDesc.includes("frontend") ||
      lowerDesc.includes("front-end")
    ) {
      criteria.notes_contains = "frontend";
    } else if (
      lowerDesc.includes("ai") ||
      lowerDesc.includes("machine learning")
    ) {
      criteria.notes_contains = "ai";
    }

    return {
      action: "delete",
      criteria,
    };
  }

  async intelligentToolRouter(
    question: string,
    conversationHistory?: ConversationMessage[]
  ): Promise<{
    tool: string;
    parameters: any;
    dateRange?: { fromDate: string; toDate: string };
  }> {
    console.log("Using mock intelligent tool router for:", question);
    if (conversationHistory && conversationHistory.length > 0) {
      console.log("Mock service ignoring conversation history for now");
    }

    const lowerQuestion = question.toLowerCase();

    // Simple mock logic for common patterns
    if (lowerQuestion.includes("delete") || lowerQuestion.includes("remove")) {
      return {
        tool: "delete_time_natural",
        parameters: { description: question },
      };
    } else if (
      lowerQuestion.includes("log") ||
      lowerQuestion.includes("track")
    ) {
      return {
        tool: "log_time_natural",
        parameters: { description: question },
      };
    } else if (
      lowerQuestion.includes("project") &&
      (lowerQuestion.includes("most time") || lowerQuestion.includes("spent"))
    ) {
      // Parse date from question for mock
      let dateRange;
      if (lowerQuestion.includes("first week of january 2025")) {
        dateRange = {
          fromDate: "2025-01-01",
          toDate: "2025-01-07",
        };
      } else if (lowerQuestion.includes("last week")) {
        const today = new Date();
        const lastWeekStart = new Date(today);
        lastWeekStart.setDate(today.getDate() - 7 - today.getDay());
        const lastWeekEnd = new Date(lastWeekStart);
        lastWeekEnd.setDate(lastWeekStart.getDate() + 6);
        dateRange = {
          fromDate: lastWeekStart.toISOString().split("T")[0],
          toDate: lastWeekEnd.toISOString().split("T")[0],
        };
      }

      return {
        tool: "ask_time_question",
        parameters: { question },
        dateRange,
      };
    } else {
      return {
        tool: "ask_time_question",
        parameters: { question },
      };
    }
  }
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
    hours: number;
    notes: string;
    date?: string;
  }> {
    const prompt = `
Parse this natural language time entry description and extract structured data:

"${description}"

Available task types (use exact names):
- "Development - AI" (for AI/ML work)
- "Development - Back-End" (for backend/API work)  
- "Development - Front-End" (for frontend/UI work)
- "DevOps" (for infrastructure/deployment)
- "Project Management / Scrum" (for project management)
- "QA Testing & UAT" (for testing)
- "Research & Analysis" (for research work)
- "Requirements Gathering & Documentation" (for documentation)

Return a JSON object with these fields:
- project_name: The project name mentioned (or best guess from: "AI POC", "Open Ended Question", "Sales Agent")
- task_name: One of the exact task names from the list above
- hours: Number of hours worked (as a number)
- notes: Clean description of work done
- date: Date in YYYY-MM-DD format if mentioned, otherwise null

Example:
Input: "Worked 3 hours on AI POC backend development yesterday"
Output: {
  "project_name": "AI POC",
  "task_name": "Development - Back-End", 
  "hours": 3,
  "notes": "Backend development work",
  "date": "2024-01-14"
}

Only return valid JSON, no other text.
`;

    const messages = this.buildConversationMessages(
      prompt,
      conversationHistory
    );

    const response = await this.client.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: messages,
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from OpenAI");
    }

    try {
      return JSON.parse(content);
    } catch (error) {
      throw new Error(`Failed to parse OpenAI response: ${content}`);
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
      model: "gpt-3.5-turbo",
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
      model: "gpt-3.5-turbo",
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
    const prompt = `
Analyze this user request to determine if they want to DELETE a time entry:

"${description}"

If this is a DELETE request, extract the criteria to identify which time entries to delete.
If this is NOT a delete request (e.g., they want to log new time), return null.

Delete keywords: delete, remove, undo, cancel, erase
Logging keywords: log, track, worked, spent time

Available projects: "Open Ended Question", "AI POC", "AI Sales Agent POC + Phase2A", "Phase 2: AI- Driven GPS Analysis for Trailer Recovery", "Business Development", "Artificial Intelligence Discovery & Proof of Concepts", "Moodle Transition & MAT Support", "IDP (Individual Development Plan)", "RTS Admin"
Available tasks: "Development - AI", "Development - Back-End", "Development - Front-End", "DevOps", "Project Management / Scrum", "QA Testing & UAT", "Research & Analysis", "Requirements Gathering & Documentation"

Return JSON:
{
  "action": "delete",
  "criteria": {
    "project_name": "exact project name if mentioned",
    "task_name": "exact task name if mentioned", 
    "date": "YYYY-MM-DD if date mentioned",
    "hours": number if specific hours mentioned,
    "notes_contains": "keyword from description if mentioned"
  }
}

Or return null if this is NOT a delete request.
`;

    try {
      const messages = this.buildConversationMessages(
        prompt,
        conversationHistory
      );

      const response = await this.client.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: messages,
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (!content || content.trim().toLowerCase() === "null") {
        return null;
      }

      return JSON.parse(content);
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
You are an intelligent tool router for a time tracking system. Analyze the user's question and determine:
1. Which tool to use
2. What parameters to pass
3. What date range to query (if applicable)

Available tools:
- ask_time_question: For questions about time tracking data, patterns, summaries
- log_time_natural: For logging new time entries
- delete_time_natural: For deleting time entries
- get_timesheet: For getting raw timesheet data
- list_projects: For listing available projects
- time_summary: For getting time summaries

User question: "${question}"

For date parsing, be very careful with specific dates:
- "first week of January 2025" = 2025-01-01 to 2025-01-07
- "second week of January 2025" = 2025-01-08 to 2025-01-14
- "last week" = previous Sunday to Saturday from current date (2025-08-27)
- "this week" = current Sunday to today
- "January 2025" = 2025-01-01 to 2025-01-31

Return JSON:
{
  "tool": "tool_name",
  "parameters": { /* tool-specific parameters */ },
  "dateRange": { "fromDate": "YYYY-MM-DD", "toDate": "YYYY-MM-DD" } // only if date-related query
}

Examples:
- "Which project did I spend most time on first week of January 2025?" 
  → {"tool": "ask_time_question", "parameters": {"question": "Which project did I spend most time on first week of January 2025?"}, "dateRange": {"fromDate": "2025-01-01", "toDate": "2025-01-07"}}

- "Log 2 hours to AI POC today"
  → {"tool": "log_time_natural", "parameters": {"description": "Log 2 hours to AI POC today"}}

- "Delete the 3 hours I logged yesterday"
  → {"tool": "delete_time_natural", "parameters": {"description": "Delete the 3 hours I logged yesterday"}}
`;

    try {
      const messages = this.buildConversationMessages(
        prompt,
        conversationHistory
      );

      const response = await this.client.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: messages,
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      return JSON.parse(content);
    } catch (error) {
      console.error("Error in intelligent tool router:", error);
      // Fallback to ask_time_question for any question
      return {
        tool: "ask_time_question",
        parameters: { question },
      };
    }
  }
}

export function createOpenAIService(): OpenAIService {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY environment variable is required");
  }

  console.log("🤖 Using Real OpenAI Service");
  return new RealOpenAIService(apiKey);
}
