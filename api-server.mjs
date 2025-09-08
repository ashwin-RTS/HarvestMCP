#!/usr/bin/env node

/**
 * HTTP API wrapper for the Harvest MCP Server
 * This allows you to use curl commands to interact with the MCP server
 */

import express from "express";
import path from "path";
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

function generateDateRange(fromDate, toDate) {
  console.log(`📅 generateDateRange: Input range ${fromDate} to ${toDate}`);

  const dates = [];
  const start = new Date(fromDate);
  const end = new Date(toDate);

  console.log(`📅 Start date: ${start.toDateString()} (day ${start.getDay()})`);
  console.log(`📅 End date: ${end.toDateString()} (day ${end.getDay()})`);

  // Include ALL days in the range (not just weekdays)
  // since user specifically said "Monday to Thursday"
  const current = new Date(start);
  while (current <= end) {
    const dateStr = current.toISOString().split("T")[0];
    const dayOfWeek = current.getDay();
    const dayName = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ][dayOfWeek];

    console.log(`📅 Processing ${dateStr} (${dayName}, day ${dayOfWeek})`);

    // Include all days in the specified range, regardless of weekend
    dates.push(dateStr);
    console.log(`📅 ✅ Added ${dateStr} (${dayName})`);

    current.setDate(current.getDate() + 1);
  }

  console.log(`📅 Final date range: [${dates.join(", ")}]`);
  return dates;
}

// API Routes

// Serve static HTML files
app.get("/", (req, res) => {
  res.sendFile(path.join(process.cwd(), "index.html"));
});

app.get("/timesheet-app", (req, res) => {
  res.sendFile(path.join(process.cwd(), "timesheet.html"));
});

// Health check endpoint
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
        const deleteInfo = await openaiService.processDeleteRequest(
          question,
          conversationHistory
        );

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

        // Handle date conversion for delete operations
        let searchDates = [];
        const today = new Date().toISOString().split("T")[0];

        if (deleteInfo.criteria.date) {
          // If date is an array of dates, check each one
          if (Array.isArray(deleteInfo.criteria.date)) {
            console.log(`📅 Processing date array:`, deleteInfo.criteria.date);

            // Check each date in the array
            for (const dateStr of deleteInfo.criteria.date) {
              try {
                // If already in YYYY-MM-DD format, use directly
                if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                  searchDates.push(dateStr);
                  console.log(`✅ Using date as-is: ${dateStr}`);
                } else {
                  // Convert natural language date
                  console.log(
                    `🔄 Converting natural language date: ${dateStr}`
                  );
                  const extractedDates = await openaiService.extractDatesWithAI(
                    dateStr,
                    conversationHistory
                  );
                  if (extractedDates && extractedDates.length > 0) {
                    searchDates.push(...extractedDates);
                    console.log(
                      `✅ Converted "${dateStr}" to: ${extractedDates.join(
                        ", "
                      )}`
                    );
                  }
                }
              } catch (error) {
                console.error(`Failed to process date "${dateStr}":`, error);
              }
            }
          } else if (typeof deleteInfo.criteria.date === "string") {
            // Single date - check if it's already in YYYY-MM-DD format or needs conversion
            if (/^\d{4}-\d{2}-\d{2}$/.test(deleteInfo.criteria.date)) {
              searchDates.push(deleteInfo.criteria.date);
            } else {
              // Convert natural language date
              try {
                const extractedDates = await openaiService.extractDatesWithAI(
                  deleteInfo.criteria.date,
                  conversationHistory
                );
                if (extractedDates && extractedDates.length > 0) {
                  searchDates.push(...extractedDates);
                }
              } catch (error) {
                console.error(
                  `Failed to convert date "${deleteInfo.criteria.date}":`,
                  error
                );
                searchDates.push(today); // Fallback to today
              }
            }
          }
        } else {
          // No date specified, search today
          searchDates.push(today);
        }

        console.log(`🗓️ Searching for entries on dates:`, searchDates);

        // Get entries for all relevant dates
        let allEntries = [];
        for (const searchDate of searchDates) {
          try {
            console.log(`📋 Fetching entries for date: ${searchDate}`);
            const entries = await harvestClient.getTimeEntries(
              searchDate,
              searchDate
            );
            console.log(`✅ Found ${entries.length} entries for ${searchDate}`);
            allEntries.push(...entries);
          } catch (error) {
            console.error(
              `❌ Failed to get entries for ${searchDate}:`,
              error.message || error
            );
            // Continue with other dates even if one fails
          }
        }

        if (allEntries.length === 0) {
          return res.json({
            question,
            answer: `No time entries found for the specified dates: ${searchDates.join(
              ", "
            )}`,
            criteria: deleteInfo.criteria,
            searchDates: searchDates,
          });
        }

        // Filter entries based on criteria
        let matchingEntries = allEntries;

        if (deleteInfo.criteria.project_name) {
          matchingEntries = matchingEntries.filter((entry) =>
            entry.project.name
              .toLowerCase()
              .includes(deleteInfo.criteria.project_name.toLowerCase())
          );
        }

        if (deleteInfo.criteria.hours) {
          console.log(`🔍 Filtering by exact hours: ${deleteInfo.criteria.hours}`);
          matchingEntries = matchingEntries.filter(
            (entry) => entry.hours === deleteInfo.criteria.hours
          );
          console.log(`📊 After hours filter: ${matchingEntries.length} entries`);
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

        // Additional filtering for contextual deletes to be more precise
        const isContextualDelete = Array.isArray(deleteInfo.criteria.date) && deleteInfo.criteria.date.length > 1;
        if (isContextualDelete && matchingEntries.length > deleteInfo.criteria.date.length) {
          console.log(`🎯 Contextual delete detected - applying additional precision filtering`);
          
          // Group entries by date and filter each date group
          const entriesByDate = {};
          matchingEntries.forEach(entry => {
            const date = entry.spent_date;
            if (!entriesByDate[date]) entriesByDate[date] = [];
            entriesByDate[date].push(entry);
          });

          // For each date, if there are multiple entries, prefer the most recent one(s)
          let preciseEntries = [];
          for (const [date, entries] of Object.entries(entriesByDate)) {
            if (entries.length === 1) {
              preciseEntries.push(entries[0]);
            } else {
              console.log(`📅 Multiple entries found for ${date} - ${entries.length} entries`);
              // Sort by creation time (more recent first) and take the most recent
              const sortedEntries = entries.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
              console.log(`🕒 Taking most recent entry: ID ${sortedEntries[0].id} (${sortedEntries[0].hours}h)`);
              preciseEntries.push(sortedEntries[0]);
            }
          }
          matchingEntries = preciseEntries;
          console.log(`✂️ After precision filtering: ${matchingEntries.length} entries`);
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
          // Check if this is a contextual delete request (like "delete these entries")
          // If the user provided specific dates through conversation context, allow multiple deletions
          const isContextualDelete =
            Array.isArray(deleteInfo.criteria.date) &&
            deleteInfo.criteria.date.length > 1;

          if (isContextualDelete) {
            console.log(
              `🗑️ Deleting ${matchingEntries.length} entries based on conversation context`
            );

            // Delete all matching entries
            const deletedEntries = [];
            for (const entry of matchingEntries) {
              try {
                await harvestClient.deleteTimeEntry(entry.id.toString());
                deletedEntries.push({
                  id: entry.id,
                  project: entry.project.name,
                  task: entry.task.name,
                  hours: entry.hours,
                  notes: entry.notes,
                  date: entry.spent_date,
                });
                console.log(
                  `✅ Deleted entry ${entry.id} - ${entry.hours}h on ${entry.project.name} from ${entry.spent_date}`
                );
              } catch (error) {
                console.error(
                  `❌ Failed to delete entry ${entry.id}:`,
                  error.message || error
                );
              }
            }

            const totalHours = deletedEntries.reduce(
              (sum, entry) => sum + entry.hours,
              0
            );

            return res.json({
              question,
              answer: `Successfully deleted ${deletedEntries.length} time entries totaling ${totalHours} hours on "${deleteInfo.criteria.project_name}".`,
              deletedEntries: deletedEntries,
              totalHours: totalHours,
            });
          } else {
            // Traditional multiple entries found - ask for more specificity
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
    // Handle time logging requests
    else if (toolInfo.tool === "log_time_natural") {
      try {
        console.log("🕐 Processing natural language time entry...");

        // Use the new processNaturalLanguageTimeEntry method to parse the request
        const parsedInfo = await openaiService.processNaturalLanguageTimeEntry(
          question
        );
        console.log("📋 Parsed time entry info:", parsedInfo);

        // Validate and find the project
        const projects = await harvestClient.getProjects();
        const targetProject = projects.find(
          (p) =>
            p.name
              .toLowerCase()
              .includes(parsedInfo.project_name.toLowerCase()) ||
            parsedInfo.project_name.toLowerCase().includes(p.name.toLowerCase())
        );

        if (!targetProject) {
          return res.json({
            question,
            answer: `Project "${
              parsedInfo.project_name
            }" not found. Available projects: ${projects
              .map((p) => p.name)
              .join(", ")}`,
            suggestedTool: toolInfo.tool,
            parameters: toolInfo.parameters,
          });
        }

        // Validate and find the task
        const tasks = await harvestClient.getTasks(targetProject.id);
        const targetTask = tasks.find(
          (t) =>
            t.name.toLowerCase().includes(parsedInfo.task_name.toLowerCase()) ||
            parsedInfo.task_name.toLowerCase().includes(t.name.toLowerCase())
        );

        if (!targetTask) {
          return res.json({
            question,
            answer: `Task "${parsedInfo.task_name}" not found for project "${
              targetProject.name
            }". Available tasks: ${tasks.map((t) => t.name).join(", ")}`,
            suggestedTool: toolInfo.tool,
            parameters: toolInfo.parameters,
          });
        }

        // Calculate total hours and hours per day
        const hoursPerDay = parsedInfo.hours_per_day;
        const totalHours = hoursPerDay * parsedInfo.dates.length;
        console.log(
          `📊 Creating ${parsedInfo.dates.length} entries with ${hoursPerDay} hours each (${totalHours} total hours)`
        );

        // Create time entries for each date
        const createdEntries = [];
        const errors = [];

        for (const date of parsedInfo.dates) {
          try {
            console.log(
              `⏰ Creating entry for ${date}: ${hoursPerDay}h on ${targetProject.name} - ${targetTask.name}`
            );

            const entry = await harvestClient.createTimeEntry({
              project_id: targetProject.id,
              task_id: targetTask.id,
              spent_date: date,
              hours: hoursPerDay,
              notes: parsedInfo.notes,
            });

            // Verify the entry was actually created by checking the response
            if (entry && entry.id) {
              createdEntries.push({
                id: entry.id,
                date: date,
                project: targetProject.name,
                task: targetTask.name,
                hours: hoursPerDay,
                notes: entry.notes,
              });
              console.log(
                `✅ Successfully created entry ${entry.id} for ${date} - verified in Harvest`
              );
            } else {
              throw new Error(
                `Invalid response from Harvest API - no entry ID returned`
              );
            }
          } catch (entryError) {
            const errorMsg = `Failed to create entry for ${date}: ${
              entryError instanceof Error ? entryError.message : entryError
            }`;
            console.error(`❌ ${errorMsg}`);
            console.error(`❌ Full error:`, entryError);
            errors.push(errorMsg);
          }
        }

        // Return results based on success/failure
        if (createdEntries.length === 0) {
          return res.json({
            question,
            answer: `Failed to create any time entries. Errors: ${errors.join(
              "; "
            )}`,
            error: errors.join("; "),
            suggestedTool: toolInfo.tool,
          });
        } else if (errors.length > 0) {
          return res.json({
            question,
            answer: `Partially successful: Created ${createdEntries.length} entries, but ${errors.length} failed. Total: ${totalHours} hours across ${parsedInfo.dates.length} days.`,
            data: {
              createdEntries,
              errors,
              totalHours: totalHours,
              hoursPerDay,
              dates: parsedInfo.dates,
              project: targetProject.name,
              task: targetTask.name,
            },
          });
        } else {
          const message =
            parsedInfo.dates.length === 1
              ? `Successfully logged ${totalHours} hours on ${targetProject.name} - ${targetTask.name} for ${parsedInfo.dates[0]}`
              : `Successfully logged ${totalHours} hours on ${
                  targetProject.name
                } - ${targetTask.name} across ${
                  parsedInfo.dates.length
                } days (${hoursPerDay} hours per day from ${
                  parsedInfo.dates[0]
                } to ${parsedInfo.dates[parsedInfo.dates.length - 1]})`;

          return res.json({
            question,
            answer: message,
            data: {
              createdEntries,
              totalHours: totalHours,
              hoursPerDay,
              dates: parsedInfo.dates,
              project: targetProject.name,
              task: targetTask.name,
            },
          });
        }
      } catch (logError) {
        console.error("❌ Error processing time entry:", logError);
        return res.json({
          question,
          answer: `Failed to log time entry: ${logError.message}`,
          error: logError.message,
          suggestedTool: toolInfo.tool,
        });
      }
    }
    // For other tool types, handle accordingly
    // TODO: Implement other tool handlers as needed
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

    // Check if this is a multi-day entry
    if (parsedEntry.isMultiDay && parsedEntry.dateRange) {
      console.log(
        `📅 Creating multi-day entries from ${parsedEntry.dateRange.fromDate} to ${parsedEntry.dateRange.toDate}`
      );

      // Generate all weekdays in the range
      const dates = generateDateRange(
        parsedEntry.dateRange.fromDate,
        parsedEntry.dateRange.toDate
      );
      const results = [];
      const errors = [];

      // Find matching project and task once
      const projects = await harvestClient.getProjects();
      const project = projects.find(
        (p) =>
          p.name
            .toLowerCase()
            .includes(parsedEntry.project_name.toLowerCase()) ||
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

      // Create entries for each date
      for (const date of dates) {
        try {
          const entry = await harvestClient.createTimeEntry({
            project_id: project.id,
            task_id: task.id,
            hours: parsedEntry.hours,
            notes: `${parsedEntry.notes} (${date})`,
            spent_date: date,
          });
          results.push({
            id: entry.id,
            date: date,
            hours: entry.hours,
          });
        } catch (error) {
          errors.push(`Failed to create entry for ${date}: ${error.message}`);
        }
      }

      // Return consolidated result
      if (errors.length > 0) {
        return res.json({
          success: true,
          message: `Multi-day time entry partially completed: ${results.length} successes, ${errors.length} failures`,
          type: "multi-day",
          results: results,
          errors: errors,
          parsedData: parsedEntry,
        });
      }

      return res.json({
        success: true,
        message: `Successfully created ${results.length} time entries from ${parsedEntry.dateRange.fromDate} to ${parsedEntry.dateRange.toDate}`,
        type: "multi-day",
        results: results,
        summary: {
          project: project.name,
          task: task.name,
          hoursPerDay: parsedEntry.hours,
          totalHours: parsedEntry.hours * dates.length,
          dateRange: dates,
        },
        parsedData: parsedEntry,
      });
    }

    // Single day entry - existing logic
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
      type: "single-day",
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

// Get projects with enhanced status information
app.get("/projects", async (req, res) => {
  try {
    const projects = await harvestClient.getProjects();
    res.json(projects.map((p) => ({
      id: p.id,
      name: p.name,
      client: p.client ? p.client.name : 'No Client',
      is_active: p.is_active,
      code: p.code || '',
      budget: p.budget,
      budget_is_monthly: p.budget_is_monthly,
      hourly_rate: p.hourly_rate,
      status: p.is_active ? 'active' : 'inactive'
    })));
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ 
      error: "Failed to get projects", 
      message: error.message 
    });
  }
});

// Enhanced timesheet endpoint with date range support
app.get("/timesheet", async (req, res) => {
  try {
    const { start_date, end_date, from_date, to_date, date } = req.query;
    
    let entries;
    
    // Support both old and new parameter names
    const fromDate = start_date || from_date;
    const toDate = end_date || to_date;
    
    if (fromDate && toDate) {
      entries = await harvestClient.getTimeEntries(fromDate, toDate);
    } else {
      const targetDate = date || new Date().toISOString().split("T")[0];
      entries = await harvestClient.getTimeEntries(targetDate, targetDate);
    }

    // Enhanced response with more metadata
    res.json(entries.map(entry => ({
      id: entry.id,
      spent_date: entry.spent_date,
      hours: entry.hours,
      notes: entry.notes,
      is_locked: entry.is_locked,
      locked_reason: entry.locked_reason,
      is_closed: entry.is_closed,
      is_billed: entry.is_billed,
      timer_started_at: entry.timer_started_at,
      started_time: entry.started_time,
      ended_time: entry.ended_time,
      is_running: entry.is_running,
      billable: entry.billable,
      budgeted: entry.budgeted,
      billable_rate: entry.billable_rate,
      cost_rate: entry.cost_rate,
      created_at: entry.created_at,
      updated_at: entry.updated_at,
      project: {
        id: entry.project.id,
        name: entry.project.name,
        code: entry.project.code
      },
      task: {
        id: entry.task.id,
        name: entry.task.name
      },
      user: entry.user ? {
        id: entry.user.id,
        name: entry.user.name
      } : null,
      client: entry.client ? {
        id: entry.client.id,
        name: entry.client.name
      } : null
    })));
  } catch (error) {
    console.error('Error fetching timesheet:', error);
    res.status(500).json({ 
      error: "Failed to get timesheet", 
      message: error.message 
    });
  }
});

// Create new time entry
app.post("/timesheet", async (req, res) => {
  try {
    const { project_id, task_id, spent_date, hours, notes } = req.body;
    
    if (!project_id || !task_id || !spent_date || !hours) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["project_id", "task_id", "spent_date", "hours"]
      });
    }
    
    const entryData = {
      project_id: parseInt(project_id),
      task_id: parseInt(task_id),
      spent_date,
      hours: parseFloat(hours),
      notes: notes || ""
    };
    
    const newEntry = await harvestClient.createTimeEntry(entryData);
    
    res.status(201).json({
      message: "Time entry created successfully",
      entry: {
        id: newEntry.id,
        spent_date: newEntry.spent_date,
        hours: newEntry.hours,
        notes: newEntry.notes,
        project: newEntry.project,
        task: newEntry.task
      }
    });
  } catch (error) {
    console.error('Error creating time entry:', error);
    res.status(500).json({ 
      error: "Failed to create time entry", 
      message: error.message 
    });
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
    const { description, conversationHistory } = req.body;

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
    const deleteInfo = await openaiService.processDeleteRequest(
      description,
      conversationHistory
    );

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
