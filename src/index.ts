#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ErrorCode,
  CallToolRequest,
} from "@modelcontextprotocol/sdk/types.js";
import {
  HarvestClient,
  Project,
  Task,
  TimeEntry,
  User,
} from "./harvest-client.js";
import { createOpenAIService, OpenAIService } from "./openai-service.js";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

class HarvestMCPServer {
  private server: Server;
  private harvestClient: HarvestClient;
  private openaiService: OpenAIService;

  constructor() {
    this.server = new Server(
      {
        name: "harvest-mcp-server",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.harvestClient = new HarvestClient(
      process.env.HARVEST_ACCOUNT_ID!,
      process.env.HARVEST_ACCESS_TOKEN!
    );

    this.openaiService = createOpenAIService();

    this.setupToolHandlers();
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: "log_time",
            description:
              "Log time to a project and task with natural language description",
            inputSchema: {
              type: "object",
              properties: {
                project_name: {
                  type: "string",
                  description:
                    "Name of the project (will search for closest match)",
                },
                task_name: {
                  type: "string",
                  description:
                    "Name of the task (will search for closest match)",
                },
                hours: {
                  type: "number",
                  description: "Number of hours to log",
                },
                notes: {
                  type: "string",
                  description: "Description of the work done",
                },
                date: {
                  type: "string",
                  description:
                    "Date in YYYY-MM-DD format (optional, defaults to today)",
                },
              },
              required: ["project_name", "task_name", "hours", "notes"],
            },
          },
          {
            name: "log_time_natural",
            description:
              "Log time using natural language description - AI will parse project, task, hours, and notes automatically",
            inputSchema: {
              type: "object",
              properties: {
                description: {
                  type: "string",
                  description:
                    "Natural language description of time to log, e.g., 'Worked 3 hours on AI POC backend development yesterday'",
                },
              },
              required: ["description"],
            },
          },
          {
            name: "get_timesheet",
            description:
              "Get timesheet entries for a specific date or date range",
            inputSchema: {
              type: "object",
              properties: {
                date: {
                  type: "string",
                  description:
                    "Date in YYYY-MM-DD format (optional, defaults to today)",
                },
                from_date: {
                  type: "string",
                  description: "Start date for range in YYYY-MM-DD format",
                },
                to_date: {
                  type: "string",
                  description: "End date for range in YYYY-MM-DD format",
                },
              },
            },
          },
          {
            name: "list_projects",
            description:
              "List all available projects that you can track time against",
            inputSchema: {
              type: "object",
              properties: {},
            },
          },
          {
            name: "list_tasks",
            description: "List all tasks for a specific project",
            inputSchema: {
              type: "object",
              properties: {
                project_name: {
                  type: "string",
                  description:
                    "Name of the project (will search for closest match)",
                },
              },
              required: ["project_name"],
            },
          },
          {
            name: "delete_time_entry",
            description: "Delete a time entry by ID",
            inputSchema: {
              type: "object",
              properties: {
                entry_id: {
                  type: "string",
                  description: "ID of the time entry to delete",
                },
              },
              required: ["entry_id"],
            },
          },
          {
            name: "delete_time_natural",
            description:
              "Delete time entries using natural language description - AI will identify entries to delete based on criteria",
            inputSchema: {
              type: "object",
              properties: {
                description: {
                  type: "string",
                  description:
                    "Natural language description of what to delete, e.g., 'delete the 2 hours I logged today on AI POC' or 'remove yesterday's backend work'",
                },
              },
              required: ["description"],
            },
          },
          {
            name: "update_time_entry",
            description: "Update an existing time entry",
            inputSchema: {
              type: "object",
              properties: {
                entry_id: {
                  type: "string",
                  description: "ID of the time entry to update",
                },
                hours: {
                  type: "number",
                  description: "New number of hours",
                },
                notes: {
                  type: "string",
                  description: "New description",
                },
              },
              required: ["entry_id"],
            },
          },
          {
            name: "get_user_profile",
            description: "Get your user profile information",
            inputSchema: {
              type: "object",
              properties: {},
            },
          },
          {
            name: "time_summary",
            description: "Get time summary for a date range",
            inputSchema: {
              type: "object",
              properties: {
                from_date: {
                  type: "string",
                  description: "Start date in YYYY-MM-DD format",
                },
                to_date: {
                  type: "string",
                  description: "End date in YYYY-MM-DD format",
                },
                group_by: {
                  type: "string",
                  enum: ["project", "task", "day"],
                  description: "How to group the summary",
                },
              },
              required: ["from_date", "to_date"],
            },
          },
          {
            name: "ask_time_question",
            description:
              "Ask natural language questions about your time tracking data - AI will analyze and provide insights",
            inputSchema: {
              type: "object",
              properties: {
                question: {
                  type: "string",
                  description:
                    "Natural language question about time tracking, e.g., 'Which project did I spend most time on last week?'",
                },
                date_range: {
                  type: "string",
                  description:
                    "Optional date range context (e.g., 'last week', 'this month', 'last 7 days')",
                },
              },
              required: ["question"],
            },
          },
          {
            name: "intelligent_ask",
            description:
              "Ask any natural language question - AI will automatically determine the right tool and provide smart answers",
            inputSchema: {
              type: "object",
              properties: {
                question: {
                  type: "string",
                  description:
                    "Any natural language question about time tracking, logging, deleting, or analysis",
                },
              },
              required: ["question"],
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(
      CallToolRequestSchema,
      async (request: CallToolRequest) => {
        const { name, arguments: args } = request.params;

        try {
          switch (name) {
            case "log_time":
              return await this.logTime(args);
            case "log_time_natural":
              return await this.logTimeNatural(args);
            case "get_timesheet":
              return await this.getTimesheet(args);
            case "list_projects":
              return await this.listProjects();
            case "list_tasks":
              return await this.listTasks(args);
            case "delete_time_entry":
              return await this.deleteTimeEntry(args);
            case "delete_time_natural":
              return await this.deleteTimeNatural(args);
            case "update_time_entry":
              return await this.updateTimeEntry(args);
            case "get_user_profile":
              return await this.getUserProfile();
            case "time_summary":
              return await this.getTimeSummary(args);
            case "ask_time_question":
              return await this.askTimeQuestion(args);
            case "intelligent_ask":
              return await this.intelligentAsk(args);
            default:
              throw new McpError(
                ErrorCode.MethodNotFound,
                `Tool ${name} not found`
              );
          }
        } catch (error) {
          throw new McpError(
            ErrorCode.InternalError,
            `Error executing tool ${name}: ${
              error instanceof Error ? error.message : "Unknown error"
            }`
          );
        }
      }
    );
  }

  private async logTime(args: any) {
    const { project_name, task_name, hours, notes, date } = args;

    // Find matching project
    const projects = await this.harvestClient.getProjects();
    const project: Project | null = this.findBestMatch(
      projects,
      project_name,
      "name"
    );

    if (!project) {
      return {
        content: [
          {
            type: "text",
            text: `Project "${project_name}" not found. Available projects: ${projects
              .map((p: Project) => p.name)
              .join(", ")}`,
          },
        ],
      };
    }

    // Find matching task
    const tasks = await this.harvestClient.getTasks(project.id);
    const task: Task | null = this.findBestMatch(tasks, task_name, "name");

    if (!task) {
      return {
        content: [
          {
            type: "text",
            text: `Task "${task_name}" not found in project "${
              project.name
            }". Available tasks: ${tasks.map((t: Task) => t.name).join(", ")}`,
          },
        ],
      };
    }

    const entry = await this.harvestClient.createTimeEntry({
      project_id: project.id,
      task_id: task.id,
      hours,
      notes,
      spent_date: date || new Date().toISOString().split("T")[0],
    });

    return {
      content: [
        {
          type: "text",
          text: `✅ Time logged successfully!\n\n**Project:** ${project.name}\n**Task:** ${task.name}\n**Hours:** ${hours}\n**Date:** ${entry.spent_date}\n**Notes:** ${notes}\n**Entry ID:** ${entry.id}`,
        },
      ],
    };
  }

  private async logTimeNatural(args: any) {
    const { description } = args;

    try {
      // Use AI to parse the natural language description
      const parsedEntry =
        await this.openaiService.processNaturalLanguageTimeEntry(description);

      // Check if this is a multi-day entry
      if (parsedEntry.isMultiDay && parsedEntry.dates.length > 1) {
        return await this.logMultiDayTime(parsedEntry);
      }

      // Single day entry - use existing logic
      const hoursPerDay = parsedEntry.hours_per_day;
      return await this.logTime({
        project_name: parsedEntry.project_name,
        task_name: parsedEntry.task_name,
        hours: hoursPerDay,
        notes: parsedEntry.notes,
        date: parsedEntry.dates[0],
      });
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Failed to parse natural language time entry: ${
              error instanceof Error ? error.message : "Unknown error"
            }\n\nPlease try being more specific, like: "Worked 3 hours on AI POC backend development yesterday"`,
          },
        ],
      };
    }
  }

  private async logMultiDayTime(parsedEntry: any) {
    const { project_name, task_name, total_hours, notes, dates } = parsedEntry;
    const hoursPerDay = total_hours / dates.length;

    try {
      const results = [];
      const errors = [];

      console.log(
        `📅 Creating ${dates.length} entries with ${hoursPerDay} hours each`
      );

      for (const date of dates) {
        try {
          const result = await this.logTime({
            project_name,
            task_name,
            hours: hoursPerDay,
            notes: `${notes} (${date})`,
            date,
          });
          results.push(result);
        } catch (error) {
          errors.push(
            `Failed to create entry for ${date}: ${
              error instanceof Error ? error.message : "Unknown error"
            }`
          );
        }
      }

      // Return consolidated result
      if (errors.length > 0) {
        return {
          content: [
            {
              type: "text",
              text: `⚠️ Multi-day time entry partially completed:\n\n✅ Successfully created ${
                results.length
              } entries\n❌ Failed: ${errors.length}\n\nErrors:\n${errors.join(
                "\n"
              )}`,
            },
          ],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: `✅ Successfully created ${
              results.length
            } time entries from ${dates[0]} to ${
              dates[dates.length - 1]
            }\n\n📊 **Summary:**\n- Project: ${project_name}\n- Task: ${task_name}\n- Hours per day: ${hoursPerDay}h\n- Total hours: ${total_hours}h\n- Date range: ${dates.join(
              ", "
            )}\n\n💡 Each entry has been logged with the specified hours for each day in the range.`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Failed to create multi-day time entries: ${
              error instanceof Error ? error.message : "Unknown error"
            }`,
          },
        ],
      };
    }
  }

  private generateDateRange(fromDate: string, toDate: string): string[] {
    const dates = [];
    const start = new Date(fromDate);
    const end = new Date(toDate);

    // Include weekdays only (Monday to Friday)
    const current = new Date(start);
    while (current <= end) {
      const dayOfWeek = current.getDay();
      // 1 = Monday, 2 = Tuesday, ..., 5 = Friday (skip weekends)
      if (dayOfWeek >= 1 && dayOfWeek <= 5) {
        dates.push(current.toISOString().split("T")[0]);
      }
      current.setDate(current.getDate() + 1);
    }

    return dates;
  }

  private async getTimesheet(args: any) {
    const { date, from_date, to_date } = args;

    let entries: TimeEntry[];
    if (from_date && to_date) {
      entries = await this.harvestClient.getTimeEntries(from_date, to_date);
    } else {
      const targetDate = date || new Date().toISOString().split("T")[0];
      entries = await this.harvestClient.getTimeEntries(targetDate, targetDate);
    }

    if (entries.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: "No time entries found for the specified date(s).",
          },
        ],
      };
    }

    const totalHours = entries.reduce(
      (sum: number, entry: TimeEntry) => sum + entry.hours,
      0
    );
    const entryText = entries
      .map(
        (entry: TimeEntry) =>
          `**${entry.project.name}** - ${entry.task.name}\n` +
          `  ⏱️  ${entry.hours}h on ${entry.spent_date}\n` +
          `  📝 ${entry.notes || "No notes"}\n` +
          `  🆔 Entry ID: ${entry.id}`
      )
      .join("\n\n");

    return {
      content: [
        {
          type: "text",
          text: `## Timesheet Summary\n\n**Total Hours:** ${totalHours}h\n**Entries:** ${entries.length}\n\n${entryText}`,
        },
      ],
    };
  }

  private async listProjects() {
    const projects = await this.harvestClient.getProjects();

    const projectText = projects
      .map(
        (project: Project) =>
          `**${project.name}** (ID: ${project.id})\n` +
          `  Client: ${project.client.name}\n` +
          `  Code: ${project.code || "N/A"}\n` +
          `  Status: ${project.is_active ? "✅ Active" : "❌ Inactive"}`
      )
      .join("\n\n");

    return {
      content: [
        {
          type: "text",
          text: `## Available Projects (${projects.length})\n\n${projectText}`,
        },
      ],
    };
  }

  private async listTasks(args: any) {
    const { project_name } = args;

    const projects = await this.harvestClient.getProjects();
    const project: Project | null = this.findBestMatch(
      projects,
      project_name,
      "name"
    );

    if (!project) {
      return {
        content: [
          {
            type: "text",
            text: `Project "${project_name}" not found. Available projects: ${projects
              .map((p: Project) => p.name)
              .join(", ")}`,
          },
        ],
      };
    }

    const tasks = await this.harvestClient.getTasks(project.id);

    const taskText = tasks
      .map(
        (task: Task) =>
          `**${task.name}** (ID: ${task.id})\n` +
          `  Status: ${task.is_active ? "✅ Active" : "❌ Inactive"}`
      )
      .join("\n\n");

    return {
      content: [
        {
          type: "text",
          text: `## Tasks for "${project.name}" (${tasks.length})\n\n${taskText}`,
        },
      ],
    };
  }

  private async deleteTimeEntry(args: any) {
    const { entry_id } = args;

    await this.harvestClient.deleteTimeEntry(entry_id);

    return {
      content: [
        {
          type: "text",
          text: `✅ Time entry ${entry_id} deleted successfully.`,
        },
      ],
    };
  }

  private async deleteTimeNatural(args: any) {
    const { description } = args;

    try {
      // First, check if this is actually a delete request
      const deleteRequest = await this.openaiService.processDeleteRequest(
        description
      );

      if (!deleteRequest) {
        return {
          content: [
            {
              type: "text",
              text: `❌ This doesn't appear to be a delete request. To delete time entries, use phrases like:
- "delete the 2 hours I logged today"
- "remove yesterday's AI POC work"
- "undo the backend work from yesterday"

If you want to log new time instead, use the log_time_natural tool.`,
            },
          ],
        };
      }

      // Get recent time entries to search through
      const today = new Date();
      const oneWeekAgo = new Date(today);
      oneWeekAgo.setDate(today.getDate() - 7);

      const entries = await this.harvestClient.getTimeEntries(
        oneWeekAgo.toISOString().split("T")[0],
        today.toISOString().split("T")[0]
      );

      // Filter entries based on criteria
      let matchingEntries = entries.filter((entry: TimeEntry) => {
        const criteria = deleteRequest.criteria;
        let matches = true;

        if (criteria.project_name) {
          matches =
            matches &&
            entry.project.name
              .toLowerCase()
              .includes(criteria.project_name.toLowerCase());
        }

        if (criteria.task_name) {
          matches =
            matches &&
            entry.task.name
              .toLowerCase()
              .includes(criteria.task_name.toLowerCase());
        }

        if (criteria.date) {
          matches = matches && entry.spent_date === criteria.date;
        }

        if (criteria.hours) {
          matches = matches && Math.abs(entry.hours - criteria.hours) < 0.1;
        }

        if (criteria.notes_contains) {
          matches =
            matches &&
            entry.notes
              ?.toLowerCase()
              .includes(criteria.notes_contains.toLowerCase());
        }

        return matches;
      });

      if (matchingEntries.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: `❌ No time entries found matching your criteria. Recent entries:

${entries
  .slice(0, 5)
  .map(
    (entry: TimeEntry) =>
      `• ${entry.project.name} - ${entry.task.name}: ${entry.hours}h on ${entry.spent_date} (ID: ${entry.id})`
  )
  .join("\n")}

Try being more specific or use delete_time_entry with a specific entry ID.`,
            },
          ],
        };
      }

      if (matchingEntries.length > 1) {
        return {
          content: [
            {
              type: "text",
              text: `⚠️  Found multiple matching entries. Please be more specific or delete individually:

${matchingEntries
  .map(
    (entry: TimeEntry) =>
      `• ${entry.project.name} - ${entry.task.name}: ${entry.hours}h on ${
        entry.spent_date
      } (ID: ${entry.id})\n  Notes: ${entry.notes || "No notes"}`
  )
  .join("\n\n")}

You can delete a specific entry by ID using: delete_time_entry with entry_id.`,
            },
          ],
        };
      }

      // Delete the single matching entry
      const entryToDelete = matchingEntries[0];
      await this.harvestClient.deleteTimeEntry(entryToDelete.id.toString());

      return {
        content: [
          {
            type: "text",
            text: `✅ Successfully deleted time entry:

**Project:** ${entryToDelete.project.name}
**Task:** ${entryToDelete.task.name}
**Hours:** ${entryToDelete.hours}h
**Date:** ${entryToDelete.spent_date}
**Notes:** ${entryToDelete.notes || "No notes"}
**Entry ID:** ${entryToDelete.id}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Failed to process delete request: ${
              error instanceof Error ? error.message : "Unknown error"
            }

Please try being more specific about what you want to delete, or use delete_time_entry with a specific entry ID.`,
          },
        ],
      };
    }
  }

  private async updateTimeEntry(args: any) {
    const { entry_id, hours, notes } = args;

    const updates: any = {};
    if (hours !== undefined) updates.hours = hours;
    if (notes !== undefined) updates.notes = notes;

    const updatedEntry = await this.harvestClient.updateTimeEntry(
      entry_id,
      updates
    );

    return {
      content: [
        {
          type: "text",
          text: `✅ Time entry updated successfully!\n\n**Entry ID:** ${updatedEntry.id}\n**Hours:** ${updatedEntry.hours}\n**Notes:** ${updatedEntry.notes}`,
        },
      ],
    };
  }

  private async getUserProfile() {
    const user = await this.harvestClient.getCurrentUser();

    return {
      content: [
        {
          type: "text",
          text: `## User Profile\n\n**Name:** ${user.first_name} ${
            user.last_name
          }\n**Email:** ${user.email}\n**Timezone:** ${
            user.timezone
          }\n**Role:** ${user.is_admin ? "Admin" : "User"}\n**Active:** ${
            user.is_active ? "Yes" : "No"
          }`,
        },
      ],
    };
  }

  private async getTimeSummary(args: any) {
    const { from_date, to_date, group_by = "project" } = args;

    const entries = await this.harvestClient.getTimeEntries(from_date, to_date);

    if (entries.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: "No time entries found for the specified date range.",
          },
        ],
      };
    }

    const summary = new Map<string, number>();

    entries.forEach((entry: TimeEntry) => {
      let key: string;
      switch (group_by) {
        case "project":
          key = entry.project.name;
          break;
        case "task":
          key = `${entry.project.name} - ${entry.task.name}`;
          break;
        case "day":
          key = entry.spent_date;
          break;
        default:
          key = entry.project.name;
      }

      summary.set(key, (summary.get(key) || 0) + entry.hours);
    });

    const totalHours = entries.reduce(
      (sum: number, entry: TimeEntry) => sum + entry.hours,
      0
    );
    const summaryText = Array.from(summary.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([key, hours]) => `**${key}:** ${hours}h`)
      .join("\n");

    return {
      content: [
        {
          type: "text",
          text: `## Time Summary (${from_date} to ${to_date})\n\n**Total Hours:** ${totalHours}h\n**Grouped by:** ${group_by}\n\n${summaryText}`,
        },
      ],
    };
  }

  private async askTimeQuestion(args: any) {
    const { question, date_range } = args;

    try {
      // Determine the date range based on the question or provided range
      const { fromDate, toDate } = this.parseDateRange(question, date_range);

      // Get time entries for the specified period
      const entries = await this.harvestClient.getTimeEntries(fromDate, toDate);

      if (entries.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: `No time entries found for the specified period (${fromDate} to ${toDate}).`,
            },
          ],
        };
      }

      // Prepare data for AI analysis
      const timeData = {
        question,
        dateRange: `${fromDate} to ${toDate}`,
        totalEntries: entries.length,
        totalHours: entries.reduce(
          (sum: number, entry: TimeEntry) => sum + entry.hours,
          0
        ),
        entries: entries.map((entry: TimeEntry) => ({
          project: entry.project.name,
          task: entry.task.name,
          hours: entry.hours,
          date: entry.spent_date,
          notes: entry.notes,
        })),
        projectSummary: this.summarizeByProject(entries),
        taskSummary: this.summarizeByTask(entries),
        dailySummary: this.summarizeByDay(entries),
      };

      // Use AI to analyze the data and answer the question
      const aiResponse = await this.openaiService.generateTimeReport(timeData);

      return {
        content: [
          {
            type: "text",
            text: `## AI Analysis: ${question}\n\n${aiResponse}\n\n### Raw Data Summary\n**Period:** ${fromDate} to ${toDate}\n**Total Hours:** ${
              timeData.totalHours
            }h\n**Total Entries:** ${
              timeData.totalEntries
            }\n\n**Top Projects by Hours:**\n${Object.entries(
              timeData.projectSummary
            )
              .sort(([, a], [, b]) => (b as number) - (a as number))
              .slice(0, 5)
              .map(([project, hours]) => `• ${project}: ${hours}h`)
              .join("\n")}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Failed to analyze time data: ${
              error instanceof Error ? error.message : "Unknown error"
            }`,
          },
        ],
      };
    }
  }

  private async intelligentAsk(args: any) {
    const { question } = args;

    try {
      console.log(`🤖 Intelligent Ask: "${question}"`);

      // Use AI to determine which tool to use
      const toolInfo = await this.openaiService.intelligentToolRouter(question);

      console.log(`🔧 Selected tool: ${toolInfo.tool}`, toolInfo.parameters);

      // If the AI provided a date range, use it to override the normal date parsing
      if (toolInfo.dateRange) {
        console.log(
          `📅 AI provided date range: ${toolInfo.dateRange.fromDate} to ${toolInfo.dateRange.toDate}`
        );

        // For ask_time_question, we need to manually get data with the correct date range
        if (toolInfo.tool === "ask_time_question") {
          return await this.askTimeQuestionWithDateRange(
            question,
            toolInfo.dateRange
          );
        }
      }

      // Execute the appropriate tool based on AI's decision
      switch (toolInfo.tool) {
        case "log_time_natural":
          return await this.logTimeNatural(toolInfo.parameters);
        case "delete_time_natural":
          return await this.deleteTimeNatural(toolInfo.parameters);
        case "ask_time_question":
          return await this.askTimeQuestion(toolInfo.parameters);
        case "get_timesheet":
          return await this.getTimesheet(toolInfo.parameters);
        case "list_projects":
          return await this.listProjects();
        case "time_summary":
          return await this.getTimeSummary(toolInfo.parameters);
        default:
          return await this.askTimeQuestion({ question });
      }
    } catch (error) {
      console.error("Error in intelligent ask:", error);
      return {
        content: [
          {
            type: "text",
            text: `❌ Failed to process question: ${
              error instanceof Error ? error.message : "Unknown error"
            }\n\nFalling back to standard time question processing...`,
          },
        ],
      };
    }
  }

  private async askTimeQuestionWithDateRange(
    question: string,
    dateRange: { fromDate: string; toDate: string }
  ) {
    try {
      console.log(
        `📊 Getting time entries for: ${dateRange.fromDate} to ${dateRange.toDate}`
      );

      // Get time entries for the AI-specified period
      const entries = await this.harvestClient.getTimeEntries(
        dateRange.fromDate,
        dateRange.toDate
      );

      if (entries.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: `No time entries found for the specified period (${dateRange.fromDate} to ${dateRange.toDate}).`,
            },
          ],
        };
      }

      // Prepare data for AI analysis
      const timeData = {
        question,
        dateRange: `${dateRange.fromDate} to ${dateRange.toDate}`,
        totalEntries: entries.length,
        totalHours: entries.reduce(
          (sum: number, entry: TimeEntry) => sum + entry.hours,
          0
        ),
        entries: entries.map((entry: TimeEntry) => ({
          project: entry.project.name,
          task: entry.task.name,
          hours: entry.hours,
          date: entry.spent_date,
          notes: entry.notes,
        })),
        projectSummary: this.summarizeByProject(entries),
        taskSummary: this.summarizeByTask(entries),
        dailySummary: this.summarizeByDay(entries),
      };

      console.log(
        `📊 Found ${entries.length} entries, ${timeData.totalHours} hours total`
      );

      // Use AI to analyze the data and answer the question
      const aiResponse = await this.openaiService.generateTimeReport(timeData);

      return {
        content: [
          {
            type: "text",
            text: `## AI Analysis: ${question}\n\n${aiResponse}\n\n### Raw Data Summary\n**Period:** ${
              dateRange.fromDate
            } to ${dateRange.toDate}\n**Total Hours:** ${
              timeData.totalHours
            }h\n**Total Entries:** ${
              timeData.totalEntries
            }\n\n**Top Projects by Hours:**\n${Object.entries(
              timeData.projectSummary
            )
              .sort(([, a], [, b]) => (b as number) - (a as number))
              .slice(0, 5)
              .map(([project, hours]) => `• ${project}: ${hours}h`)
              .join("\n")}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Failed to analyze time data: ${
              error instanceof Error ? error.message : "Unknown error"
            }`,
          },
        ],
      };
    }
  }

  private parseDateRange(
    question: string,
    dateRange?: string
  ): { fromDate: string; toDate: string } {
    const today = new Date();
    const questionLower = (question + " " + (dateRange || "")).toLowerCase();

    console.log(`🔍 Parsing date from: "${questionLower}"`);

    // Handle specific month and year patterns like "first week of January 2025"
    const monthYearMatch = questionLower.match(
      /(first|1st|second|2nd|third|3rd|fourth|4th|last)\s+week\s+of\s+(\w+)\s+(\d{4})/
    );
    if (monthYearMatch) {
      console.log(`📅 Found month/year match: ${monthYearMatch[0]}`);
      const weekIndicator = monthYearMatch[1];
      const monthName = monthYearMatch[2];
      const year = parseInt(monthYearMatch[3]);

      const months = [
        "january",
        "february",
        "march",
        "april",
        "may",
        "june",
        "july",
        "august",
        "september",
        "october",
        "november",
        "december",
      ];
      const monthIndex = months.indexOf(monthName);

      console.log(
        `📅 Month: ${monthName} (index: ${monthIndex}), Year: ${year}, Week: ${weekIndicator}`
      );

      if (monthIndex !== -1) {
        const monthStart = new Date(year, monthIndex, 1);
        let weekStart: Date;
        let weekEnd: Date;

        if (weekIndicator.includes("first") || weekIndicator.includes("1st")) {
          // First week of the month
          weekStart = new Date(year, monthIndex, 1);
          // Find the first Sunday of the month or use the 1st if it's Sunday
          while (weekStart.getDay() !== 0 && weekStart.getDate() <= 7) {
            weekStart.setDate(weekStart.getDate() + 1);
          }
          if (weekStart.getDate() > 7) {
            weekStart = new Date(year, monthIndex, 1);
          }
          weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
        } else if (
          weekIndicator.includes("second") ||
          weekIndicator.includes("2nd")
        ) {
          weekStart = new Date(year, monthIndex, 8);
          while (weekStart.getDay() !== 0) {
            weekStart.setDate(weekStart.getDate() + 1);
          }
          weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
        } else if (
          weekIndicator.includes("third") ||
          weekIndicator.includes("3rd")
        ) {
          weekStart = new Date(year, monthIndex, 15);
          while (weekStart.getDay() !== 0) {
            weekStart.setDate(weekStart.getDate() + 1);
          }
          weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
        } else if (
          weekIndicator.includes("fourth") ||
          weekIndicator.includes("4th")
        ) {
          weekStart = new Date(year, monthIndex, 22);
          while (weekStart.getDay() !== 0) {
            weekStart.setDate(weekStart.getDate() + 1);
          }
          weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
        } else {
          // Default to first week
          weekStart = new Date(year, monthIndex, 1);
          weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
        }

        const result = {
          fromDate: weekStart.toISOString().split("T")[0],
          toDate: weekEnd.toISOString().split("T")[0],
        };
        console.log(
          `📅 Calculated date range: ${result.fromDate} to ${result.toDate}`
        );
        return result;
      }
    }

    // Handle specific months like "January 2025"
    const monthMatch = questionLower.match(/(\w+)\s+(\d{4})/);
    if (monthMatch) {
      const monthName = monthMatch[1];
      const year = parseInt(monthMatch[2]);
      const months = [
        "january",
        "february",
        "march",
        "april",
        "may",
        "june",
        "july",
        "august",
        "september",
        "october",
        "november",
        "december",
      ];
      const monthIndex = months.indexOf(monthName);

      if (monthIndex !== -1) {
        const monthStart = new Date(year, monthIndex, 1);
        const monthEnd = new Date(year, monthIndex + 1, 0); // Last day of month

        return {
          fromDate: monthStart.toISOString().split("T")[0],
          toDate: monthEnd.toISOString().split("T")[0],
        };
      }
    }

    // Handle specific date ranges like "2025-01-01 to 2025-01-07"
    const dateRangeMatch = questionLower.match(
      /(\d{4}-\d{2}-\d{2})\s+(?:to|through|-)\s+(\d{4}-\d{2}-\d{2})/
    );
    if (dateRangeMatch) {
      return {
        fromDate: dateRangeMatch[1],
        toDate: dateRangeMatch[2],
      };
    }

    if (questionLower.includes("last week")) {
      const lastWeekStart = new Date(today);
      lastWeekStart.setDate(today.getDate() - 7 - today.getDay()); // Start of last week (Sunday)
      const lastWeekEnd = new Date(lastWeekStart);
      lastWeekEnd.setDate(lastWeekStart.getDate() + 6); // End of last week (Saturday)

      return {
        fromDate: lastWeekStart.toISOString().split("T")[0],
        toDate: lastWeekEnd.toISOString().split("T")[0],
      };
    }

    if (questionLower.includes("this week")) {
      const thisWeekStart = new Date(today);
      thisWeekStart.setDate(today.getDate() - today.getDay()); // Start of this week (Sunday)

      return {
        fromDate: thisWeekStart.toISOString().split("T")[0],
        toDate: today.toISOString().split("T")[0],
      };
    }

    if (questionLower.includes("last 7 days")) {
      const sevenDaysAgo = new Date(today);
      sevenDaysAgo.setDate(today.getDate() - 7);

      return {
        fromDate: sevenDaysAgo.toISOString().split("T")[0],
        toDate: today.toISOString().split("T")[0],
      };
    }

    if (questionLower.includes("this month")) {
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

      return {
        fromDate: monthStart.toISOString().split("T")[0],
        toDate: today.toISOString().split("T")[0],
      };
    }

    // Default to last 7 days
    const defaultStart = new Date(today);
    defaultStart.setDate(today.getDate() - 7);

    return {
      fromDate: defaultStart.toISOString().split("T")[0],
      toDate: today.toISOString().split("T")[0],
    };
  }

  private summarizeByProject(entries: TimeEntry[]): Record<string, number> {
    const summary: Record<string, number> = {};
    entries.forEach((entry) => {
      summary[entry.project.name] =
        (summary[entry.project.name] || 0) + entry.hours;
    });
    return summary;
  }

  private summarizeByTask(entries: TimeEntry[]): Record<string, number> {
    const summary: Record<string, number> = {};
    entries.forEach((entry) => {
      const key = `${entry.project.name} - ${entry.task.name}`;
      summary[key] = (summary[key] || 0) + entry.hours;
    });
    return summary;
  }

  private summarizeByDay(entries: TimeEntry[]): Record<string, number> {
    const summary: Record<string, number> = {};
    entries.forEach((entry) => {
      summary[entry.spent_date] =
        (summary[entry.spent_date] || 0) + entry.hours;
    });
    return summary;
  }

  private findBestMatch<T extends Record<string, any>>(
    items: T[],
    searchTerm: string,
    field: keyof T
  ): T | null {
    if (!items.length) return null;

    const searchLower = searchTerm.toLowerCase();

    // Exact match
    const exact = items.find(
      (item) => String(item[field]).toLowerCase() === searchLower
    );
    if (exact) return exact;

    // Starts with match
    const startsWith = items.find((item) =>
      String(item[field]).toLowerCase().startsWith(searchLower)
    );
    if (startsWith) return startsWith;

    // Contains match
    const contains = items.find((item) =>
      String(item[field]).toLowerCase().includes(searchLower)
    );
    if (contains) return contains;

    return null;
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("Harvest MCP server running on stdio");
  }
}

const server = new HarvestMCPServer();
server.run().catch(console.error);
