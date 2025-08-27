#!/usr/bin/env node

/**
 * HTTP API wrapper for the Harvest MCP Server
 * This allows you to use curl commands to interact with the MCP server
 */

import express from "express";
import { HarvestClient } from "./dist/harvest-client.js";
import { createOpenAIService } from "./dist/openai-service.js";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// CORS middleware
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept"
  );
  if (req.method === "OPTIONS") {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Serve static files (the HTML frontend)
app.use(express.static("./"));

// Initialize services
const harvestClient = new HarvestClient(
  process.env.HARVEST_ACCOUNT_ID,
  process.env.HARVEST_ACCESS_TOKEN
);

const openaiService = createOpenAIService();

// Helper functions (copied from the MCP server)
function parseDateRange(question, dateRange) {
  const today = new Date();
  const questionLower = (question + " " + (dateRange || "")).toLowerCase();

  if (questionLower.includes("last week")) {
    const lastWeekStart = new Date(today);
    lastWeekStart.setDate(today.getDate() - 7 - today.getDay());
    const lastWeekEnd = new Date(lastWeekStart);
    lastWeekEnd.setDate(lastWeekStart.getDate() + 6);

    return {
      fromDate: lastWeekStart.toISOString().split("T")[0],
      toDate: lastWeekEnd.toISOString().split("T")[0],
    };
  }

  if (questionLower.includes("this week")) {
    const thisWeekStart = new Date(today);
    thisWeekStart.setDate(today.getDate() - today.getDay());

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

function summarizeByProject(entries) {
  const summary = {};
  entries.forEach((entry) => {
    summary[entry.project.name] =
      (summary[entry.project.name] || 0) + entry.hours;
  });
  return summary;
}

function summarizeByTask(entries) {
  const summary = {};
  entries.forEach((entry) => {
    const key = `${entry.project.name} - ${entry.task.name}`;
    summary[key] = (summary[key] || 0) + entry.hours;
  });
  return summary;
}

function summarizeByDay(entries) {
  const summary = {};
  entries.forEach((entry) => {
    summary[entry.spent_date] = (summary[entry.spent_date] || 0) + entry.hours;
  });
  return summary;
}

function findBestTaskMatch(tasks, searchTerm) {
  if (!tasks.length) return null;

  const searchLower = searchTerm.toLowerCase();

  // Exact match
  let match = tasks.find((task) => task.name.toLowerCase() === searchLower);
  if (match) return match;

  // Contains match (both directions)
  match = tasks.find(
    (task) =>
      task.name.toLowerCase().includes(searchLower) ||
      searchLower.includes(task.name.toLowerCase())
  );
  if (match) return match;

  // Fuzzy matching for common task patterns
  const taskMappings = {
    "ai development": ["Development - AI", "AI"],
    "backend development": ["Development - Back-End", "Back-End"],
    "back-end development": ["Development - Back-End", "Back-End"],
    "frontend development": ["Development - Front-End", "Front-End"],
    "front-end development": ["Development - Front-End", "Front-End"],
    devops: ["DevOps"],
    "project management": ["Project Management / Scrum", "Project Management"],
    scrum: ["Project Management / Scrum"],
    testing: ["QA Testing & UAT", "Testing"],
    qa: ["QA Testing & UAT"],
    research: ["Research & Analysis"],
    analysis: ["Research & Analysis"],
    requirements: ["Requirements Gathering & Documentation"],
    documentation: ["Requirements Gathering & Documentation"],
  };

  // Check mappings
  const mappedNames = taskMappings[searchLower] || [];
  for (const mappedName of mappedNames) {
    match = tasks.find(
      (task) =>
        task.name.toLowerCase().includes(mappedName.toLowerCase()) ||
        mappedName.toLowerCase().includes(task.name.toLowerCase())
    );
    if (match) return match;
  }

  // Word-based partial matching
  const searchWords = searchLower.split(/[\s\-_]+/);
  match = tasks.find((task) => {
    const taskWords = task.name.toLowerCase().split(/[\s\-_]+/);
    return searchWords.some((searchWord) =>
      taskWords.some(
        (taskWord) =>
          taskWord.includes(searchWord) || searchWord.includes(taskWord)
      )
    );
  });

  return match;
}

// API Routes

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", message: "Harvest MCP API Server is running" });
});

// Ask time questions (intelligent router)
app.post("/ask", async (req, res) => {
  try {
    const { question, date_range, conversationHistory } = req.body;

    if (!question) {
      return res.status(400).json({
        error: "Question is required",
        example: {
          question: "Which project did I spend the most time on last week?",
        },
      });
    }

    console.log(`🤖 Intelligent Question: ${question}`);
    if (conversationHistory && conversationHistory.length > 0) {
      console.log(
        `📝 Conversation context: ${conversationHistory.length} previous messages`
      );
    }

    // Use AI to determine which tool to use and what date range
    const toolInfo = await openaiService.intelligentToolRouter(
      question,
      conversationHistory
    );
    console.log(`🔧 AI selected tool: ${toolInfo.tool}`, toolInfo.parameters);

    let fromDate, toDate;

    // Use AI-provided date range if available, otherwise fall back to manual parsing
    if (toolInfo.dateRange) {
      fromDate = toolInfo.dateRange.fromDate;
      toDate = toolInfo.dateRange.toDate;
      console.log(`📅 AI provided date range: ${fromDate} to ${toDate}`);
    } else {
      const dateRange = parseDateRange(question, date_range);
      fromDate = dateRange.fromDate;
      toDate = dateRange.toDate;
      console.log(`📅 Manual date range: ${fromDate} to ${toDate}`);
    }

    // For question-type queries, get time entries and analyze
    if (toolInfo.tool === "ask_time_question") {
      // Get time entries
      const entries = await harvestClient.getTimeEntries(fromDate, toDate);

      if (entries.length === 0) {
        return res.json({
          question,
          answer: `No time entries found for the specified period (${fromDate} to ${toDate}).`,
          data: {
            dateRange: `${fromDate} to ${toDate}`,
            totalEntries: 0,
            totalHours: 0,
          },
        });
      }

      // Prepare data for AI analysis
      const timeData = {
        question,
        dateRange: `${fromDate} to ${toDate}`,
        totalEntries: entries.length,
        totalHours: entries.reduce((sum, entry) => sum + entry.hours, 0),
        entries: entries.map((entry) => ({
          project: entry.project.name,
          task: entry.task.name,
          hours: entry.hours,
          date: entry.spent_date,
          notes: entry.notes,
        })),
        projectSummary: summarizeByProject(entries),
        taskSummary: summarizeByTask(entries),
        dailySummary: summarizeByDay(entries),
      };

      console.log(
        `📊 Found ${entries.length} entries, ${timeData.totalHours} hours total`
      );

      // Get AI analysis
      const aiResponse = await openaiService.generateTimeReport(timeData);

      // Return response
      return res.json({
        question,
        answer: aiResponse,
        data: {
          dateRange: timeData.dateRange,
          totalHours: timeData.totalHours,
          totalEntries: timeData.totalEntries,
          topProjects: Object.entries(timeData.projectSummary)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([project, hours]) => ({ project, hours })),
          dailyBreakdown: timeData.dailySummary,
        },
      });
    }

    // For other tool types, handle accordingly
    else if (toolInfo.tool === "delete_time_natural") {
      // Handle delete requests by calling our delete logic
      try {
        const deleteInfo = await openaiService.processDeleteRequest(question);

        if (!deleteInfo) {
          return res.json({
            question,
            answer:
              "This doesn't appear to be a delete request. Try phrases like 'delete the 2 hours I logged today' or 'remove yesterday's AI work'",
            suggestedTool: toolInfo.tool,
            parameters: toolInfo.parameters,
          });
        }

        console.log(`🎯 Delete criteria:`, deleteInfo.criteria);

        // Get today's timesheet entries to search through
        const today = new Date().toISOString().split("T")[0];
        const searchDate = deleteInfo.criteria.date || today;

        const entries = await harvestClient.getTimeEntries(
          searchDate,
          searchDate
        );

        if (entries.length === 0) {
          return res.json({
            question,
            answer: `No time entries found for ${searchDate}`,
            criteria: deleteInfo.criteria,
          });
        }

        // Filter entries based on criteria
        let matchingEntries = entries;

        if (deleteInfo.criteria.project_name) {
          matchingEntries = matchingEntries.filter((entry) =>
            entry.project.name
              .toLowerCase()
              .includes(deleteInfo.criteria.project_name.toLowerCase())
          );
        }

        if (deleteInfo.criteria.hours) {
          matchingEntries = matchingEntries.filter(
            (entry) => entry.hours === deleteInfo.criteria.hours
          );
        }

        if (deleteInfo.criteria.notes_contains) {
          matchingEntries = matchingEntries.filter(
            (entry) =>
              entry.notes &&
              entry.notes
                .toLowerCase()
                .includes(deleteInfo.criteria.notes_contains.toLowerCase())
          );
        }

        if (matchingEntries.length === 0) {
          return res.json({
            question,
            answer: "No time entries found matching the criteria",
            criteria: deleteInfo.criteria,
            availableEntries: entries.map((e) => ({
              id: e.id,
              project: e.project.name,
              hours: e.hours,
              notes: e.notes,
              date: e.spent_date,
            })),
          });
        }

        if (matchingEntries.length > 1) {
          return res.json({
            question,
            answer: "Multiple entries found. Please be more specific.",
            criteria: deleteInfo.criteria,
            matchingEntries: matchingEntries.map((e) => ({
              id: e.id,
              project: e.project.name,
              task: e.task.name,
              hours: e.hours,
              notes: e.notes,
              date: e.spent_date,
            })),
          });
        }

        // Delete the single matching entry
        const entryToDelete = matchingEntries[0];
        await harvestClient.deleteTimeEntry(entryToDelete.id.toString());

        return res.json({
          question,
          answer: `Successfully deleted time entry: ${entryToDelete.hours} hours on "${entryToDelete.project.name}" - ${entryToDelete.task.name} from ${entryToDelete.spent_date}. Notes: "${entryToDelete.notes}"`,
          deletedEntry: {
            id: entryToDelete.id,
            project: entryToDelete.project.name,
            task: entryToDelete.task.name,
            hours: entryToDelete.hours,
            notes: entryToDelete.notes,
            date: entryToDelete.spent_date,
          },
          criteria: deleteInfo.criteria,
        });
      } catch (deleteError) {
        return res.json({
          question,
          answer: `Failed to delete time entry: ${deleteError.message}`,
          error: deleteError.message,
        });
      }
    }
    // For other tool types, handle accordingly
    // TODO: Implement other tool handlers (log, etc.) as needed
    else {
      return res.json({
        question,
        answer: `This question requires the ${toolInfo.tool} tool which is not yet implemented in the HTTP API. Please use the MCP interface directly.`,
        suggestedTool: toolInfo.tool,
        parameters: toolInfo.parameters,
      });
    }
  } catch (error) {
    console.error("Error processing question:", error);
    res.status(500).json({
      error: "Failed to process question",
      message: error.message,
    });
  }
});

// Log time with natural language (with intelligent routing for delete detection)
app.post("/log", async (req, res) => {
  try {
    const { description, conversationHistory } = req.body;

    if (!description) {
      return res.status(400).json({
        error: "Description is required",
        example: {
          description: "Worked 3 hours on AI POC backend development yesterday",
        },
      });
    }

    console.log(`📝 Processing: ${description}`);
    if (conversationHistory && conversationHistory.length > 0) {
      console.log(
        `📝 Conversation context: ${conversationHistory.length} previous messages`
      );
    }

    // First, use intelligent routing to detect if this is actually a delete request
    const toolInfo = await openaiService.intelligentToolRouter(
      description,
      conversationHistory
    );
    console.log(`🔧 Detected tool: ${toolInfo.tool}`);

    // If it's a delete request, redirect to delete logic
    if (toolInfo.tool === "delete_time_natural") {
      console.log(`🗑️ Redirecting to delete logic`);

      const deleteInfo = await openaiService.processDeleteRequest(
        description,
        conversationHistory
      );

      if (!deleteInfo) {
        return res.status(400).json({
          error: "Could not parse delete request",
          suggestion:
            "Try phrases like 'delete the 2 hours I logged today' or 'remove yesterday's AI work'",
        });
      }

      console.log(`🎯 Delete criteria:`, deleteInfo.criteria);

      // Get entries to search for deletion
      const today = new Date().toISOString().split("T")[0];
      const searchDate = deleteInfo.criteria.date || today;
      const entries = await harvestClient.getTimeEntries(
        searchDate,
        searchDate
      );

      if (entries.length === 0) {
        return res.json({
          success: false,
          message: `No time entries found for ${searchDate}`,
          criteria: deleteInfo.criteria,
        });
      }

      // Filter entries based on delete criteria
      let matchingEntries = entries;

      if (deleteInfo.criteria.project_name) {
        matchingEntries = matchingEntries.filter((entry) =>
          entry.project.name
            .toLowerCase()
            .includes(deleteInfo.criteria.project_name.toLowerCase())
        );
      }

      if (deleteInfo.criteria.hours) {
        matchingEntries = matchingEntries.filter(
          (entry) => entry.hours === deleteInfo.criteria.hours
        );
      }

      if (deleteInfo.criteria.notes_contains) {
        matchingEntries = matchingEntries.filter(
          (entry) =>
            entry.notes &&
            entry.notes
              .toLowerCase()
              .includes(deleteInfo.criteria.notes_contains.toLowerCase())
        );
      }

      if (matchingEntries.length === 0) {
        return res.json({
          success: false,
          message: "No time entries found matching the delete criteria",
          criteria: deleteInfo.criteria,
          availableEntries: entries.map((e) => ({
            id: e.id,
            project: e.project.name,
            hours: e.hours,
            notes: e.notes,
            date: e.spent_date,
          })),
        });
      }

      if (matchingEntries.length > 1) {
        return res.json({
          success: false,
          message:
            "Multiple entries match the criteria. Please be more specific.",
          criteria: deleteInfo.criteria,
          matchingEntries: matchingEntries.map((e) => ({
            id: e.id,
            project: e.project.name,
            hours: e.hours,
            notes: e.notes,
            date: e.spent_date,
          })),
        });
      }

      // Delete the single matching entry
      const entryToDelete = matchingEntries[0];
      await harvestClient.deleteTimeEntry(entryToDelete.id.toString());

      return res.json({
        success: true,
        message: `Time entry deleted successfully!`,
        deletedEntry: {
          id: entryToDelete.id,
          project: entryToDelete.project.name,
          task: entryToDelete.task.name,
          hours: entryToDelete.hours,
          notes: entryToDelete.notes,
          date: entryToDelete.spent_date,
        },
      });
    }

    // If it's not a delete request, proceed with normal logging
    console.log(`📝 Logging: ${description}`);

    // Parse with AI
    const parsedEntry = await openaiService.processNaturalLanguageTimeEntry(
      description,
      conversationHistory
    );
    console.log("🤖 Parsed:", parsedEntry);

    // Find matching project and task (simplified version)
    const projects = await harvestClient.getProjects();
    const project = projects.find(
      (p) =>
        p.name.toLowerCase().includes(parsedEntry.project_name.toLowerCase()) ||
        parsedEntry.project_name.toLowerCase().includes(p.name.toLowerCase())
    );

    if (!project) {
      return res.status(400).json({
        error: `Project "${parsedEntry.project_name}" not found`,
        availableProjects: projects.map((p) => p.name),
        parsedData: parsedEntry,
      });
    }

    const tasks = await harvestClient.getTasks(project.id);
    const task = findBestTaskMatch(tasks, parsedEntry.task_name);

    if (!task) {
      return res.status(400).json({
        error: `Task "${parsedEntry.task_name}" not found in project "${project.name}"`,
        availableTasks: tasks.map((t) => t.name),
        parsedData: parsedEntry,
        suggestion: `Try using one of these task names: ${tasks
          .slice(0, 5)
          .map((t) => `"${t.name}"`)
          .join(", ")}`,
      });
    }

    // Create time entry
    const entry = await harvestClient.createTimeEntry({
      project_id: project.id,
      task_id: task.id,
      hours: parsedEntry.hours,
      notes: parsedEntry.notes,
      spent_date: parsedEntry.date || new Date().toISOString().split("T")[0],
    });

    res.json({
      success: true,
      message: "Time logged successfully!",
      entry: {
        id: entry.id,
        project: project.name,
        task: task.name,
        hours: entry.hours,
        date: entry.spent_date,
        notes: entry.notes,
      },
      parsedData: parsedEntry,
    });
  } catch (error) {
    console.error("Error logging time:", error);
    res.status(500).json({
      error: "Failed to log time",
      message: error.message,
    });
  }
});

// Get projects
app.get("/projects", async (req, res) => {
  try {
    const projects = await harvestClient.getProjects();
    res.json({
      projects: projects.map((p) => ({
        id: p.id,
        name: p.name,
        client: p.client.name,
        active: p.is_active,
      })),
    });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to get projects", message: error.message });
  }
});

// Get timesheet
app.get("/timesheet", async (req, res) => {
  try {
    const { from_date, to_date, date } = req.query;

    let entries;
    if (from_date && to_date) {
      entries = await harvestClient.getTimeEntries(from_date, to_date);
    } else {
      const targetDate = date || new Date().toISOString().split("T")[0];
      entries = await harvestClient.getTimeEntries(targetDate, targetDate);
    }

    const totalHours = entries.reduce((sum, entry) => sum + entry.hours, 0);

    res.json({
      totalHours,
      totalEntries: entries.length,
      entries: entries.map((entry) => ({
        id: entry.id,
        project: entry.project.name,
        task: entry.task.name,
        hours: entry.hours,
        date: entry.spent_date,
        notes: entry.notes,
      })),
    });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to get timesheet", message: error.message });
  }
});

// Delete time entry
app.delete("/timesheet/:entryId", async (req, res) => {
  try {
    const { entryId } = req.params;

    if (!entryId) {
      return res.status(400).json({
        error: "Entry ID is required",
        example: "DELETE /timesheet/123456",
      });
    }

    console.log(`🗑️ Deleting time entry: ${entryId}`);

    await harvestClient.deleteTimeEntry(parseInt(entryId));

    res.json({
      success: true,
      message: `Time entry ${entryId} deleted successfully`,
      entryId: parseInt(entryId),
    });
  } catch (error) {
    console.error("Error deleting time entry:", error);
    res.status(500).json({
      error: "Failed to delete time entry",
      message: error.message,
    });
  }
});

// Update time entry
app.put("/timesheet/:entryId", async (req, res) => {
  try {
    const { entryId } = req.params;
    const { hours, notes } = req.body;

    if (!entryId) {
      return res.status(400).json({
        error: "Entry ID is required",
        example: "PUT /timesheet/123456",
      });
    }

    console.log(`✏️ Updating time entry: ${entryId}`);

    const updateData = {};
    if (hours !== undefined) updateData.hours = hours;
    if (notes !== undefined) updateData.notes = notes;

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        error: "At least one field (hours or notes) is required to update",
        example: { hours: 3.5, notes: "Updated work description" },
      });
    }

    const updatedEntry = await harvestClient.updateTimeEntry(
      parseInt(entryId),
      updateData
    );

    res.json({
      success: true,
      message: "Time entry updated successfully",
      entry: {
        id: updatedEntry.id,
        project: updatedEntry.project.name,
        task: updatedEntry.task.name,
        hours: updatedEntry.hours,
        date: updatedEntry.spent_date,
        notes: updatedEntry.notes,
      },
    });
  } catch (error) {
    console.error("Error updating time entry:", error);
    res.status(500).json({
      error: "Failed to update time entry",
      message: error.message,
    });
  }
});

// Delete time entries with natural language
app.post("/delete", async (req, res) => {
  try {
    const { description } = req.body;

    if (!description) {
      return res.status(400).json({
        error: "Description is required",
        example: {
          description: "Delete the 2 hours I logged today on AI POC",
        },
      });
    }

    console.log(`🗑️ Delete request: ${description}`);

    // Use AI to parse the delete request
    const deleteInfo = await openaiService.processDeleteRequest(description);

    if (!deleteInfo) {
      return res.status(400).json({
        error: "This doesn't appear to be a delete request",
        suggestion:
          "Try phrases like 'delete the 2 hours I logged today' or 'remove yesterday's AI work'",
      });
    }

    console.log(`🎯 Delete criteria:`, deleteInfo.criteria);

    // Get today's timesheet entries to search through
    const today = new Date().toISOString().split("T")[0];
    const searchDate = deleteInfo.criteria.date || today;

    const entries = await harvestClient.getTimeEntries(searchDate, searchDate);

    if (entries.length === 0) {
      return res.json({
        success: false,
        message: `No time entries found for ${searchDate}`,
        criteria: deleteInfo.criteria,
      });
    }

    // Filter entries based on criteria
    let matchingEntries = entries;

    if (deleteInfo.criteria.project_name) {
      matchingEntries = matchingEntries.filter((entry) =>
        entry.project.name
          .toLowerCase()
          .includes(deleteInfo.criteria.project_name.toLowerCase())
      );
    }

    if (deleteInfo.criteria.hours) {
      matchingEntries = matchingEntries.filter(
        (entry) => entry.hours === deleteInfo.criteria.hours
      );
    }

    if (deleteInfo.criteria.notes_contains) {
      matchingEntries = matchingEntries.filter(
        (entry) =>
          entry.notes &&
          entry.notes
            .toLowerCase()
            .includes(deleteInfo.criteria.notes_contains.toLowerCase())
      );
    }

    if (matchingEntries.length === 0) {
      return res.json({
        success: false,
        message: "No time entries found matching the criteria",
        criteria: deleteInfo.criteria,
        availableEntries: entries.map((e) => ({
          id: e.id,
          project: e.project.name,
          hours: e.hours,
          notes: e.notes,
          date: e.spent_date,
        })),
      });
    }

    if (matchingEntries.length > 1) {
      return res.json({
        success: false,
        message: "Multiple entries found. Please be more specific.",
        criteria: deleteInfo.criteria,
        matchingEntries: matchingEntries.map((e) => ({
          id: e.id,
          project: e.project.name,
          task: e.task.name,
          hours: e.hours,
          notes: e.notes,
          date: e.spent_date,
        })),
      });
    }

    // Delete the single matching entry
    const entryToDelete = matchingEntries[0];
    await harvestClient.deleteTimeEntry(entryToDelete.id.toString());

    res.json({
      success: true,
      message: "Time entry deleted successfully!",
      deletedEntry: {
        id: entryToDelete.id,
        project: entryToDelete.project.name,
        task: entryToDelete.task.name,
        hours: entryToDelete.hours,
        notes: entryToDelete.notes,
        date: entryToDelete.spent_date,
      },
      criteria: deleteInfo.criteria,
    });
  } catch (error) {
    console.error("Error deleting time entry:", error);
    res.status(500).json({
      error: "Failed to delete time entry",
      message: error.message,
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Harvest MCP API Server running on http://localhost:${PORT}`);
  console.log(`🌐 Frontend available at: http://localhost:${PORT}/index.html`);
  console.log(`\n📚 Available endpoints:`);
  console.log(`  GET    /health - Health check`);
  console.log(
    `  POST   /ask - Ask time tracking questions (intelligent routing)`
  );
  console.log(`  POST   /log - Log time with natural language`);
  console.log(`  POST   /delete - Delete time entries with natural language`);
  console.log(`  GET    /projects - Get available projects`);
  console.log(`  GET    /timesheet - Get timesheet entries`);
  console.log(`  DELETE /timesheet/:id - Delete time entry by ID`);
  console.log(`  PUT    /timesheet/:id - Update time entry`);
  console.log(`\n💡 Example curl commands:`);
  console.log(
    `  curl -X POST http://localhost:${PORT}/ask -H "Content-Type: application/json" -d '{"question":"Which project did I spend the most time on last week?"}'`
  );
  console.log(
    `  curl -X POST http://localhost:${PORT}/log -H "Content-Type: application/json" -d '{"description":"Worked 2 hours on AI development today"}'`
  );
  console.log(`  curl http://localhost:${PORT}/projects`);
  console.log(`  curl http://localhost:${PORT}/timesheet?date=2025-08-27`);
});
