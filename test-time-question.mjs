#!/usr/bin/env node

/**
 * Test script to answer: "Which project did I spend the most time on last week?"
 */

import { HarvestClient } from "./dist/harvest-client.js";
import { createOpenAIService } from "./dist/openai-service.js";
import dotenv from "dotenv";

dotenv.config();

async function testTimeQuestionAnalysis() {
  console.log("🧪 Testing AI-Powered Time Analysis...\n");

  try {
    // Initialize services
    const harvestClient = new HarvestClient(
      process.env.HARVEST_ACCOUNT_ID,
      process.env.HARVEST_ACCESS_TOKEN
    );

    const openaiService = createOpenAIService();

    console.log("📅 Calculating last week date range...");

    // Calculate last week's dates
    const today = new Date();
    const lastWeekStart = new Date(today);
    lastWeekStart.setDate(today.getDate() - 7 - today.getDay()); // Start of last week (Sunday)
    const lastWeekEnd = new Date(lastWeekStart);
    lastWeekEnd.setDate(lastWeekStart.getDate() + 6); // End of last week (Saturday)

    const fromDate = lastWeekStart.toISOString().split("T")[0];
    const toDate = lastWeekEnd.toISOString().split("T")[0];

    console.log(`Last week: ${fromDate} to ${toDate}\n`);

    // Get time entries for last week
    console.log("📊 Fetching your time entries for last week...");
    const entries = await harvestClient.getTimeEntries(fromDate, toDate);

    console.log(`Found ${entries.length} time entries\n`);

    if (entries.length === 0) {
      console.log("❌ No time entries found for last week.");
      return;
    }

    // Analyze the data
    const projectSummary = {};
    const taskSummary = {};
    const dailySummary = {};
    let totalHours = 0;

    entries.forEach((entry) => {
      // Project summary
      projectSummary[entry.project.name] =
        (projectSummary[entry.project.name] || 0) + entry.hours;

      // Task summary
      const taskKey = `${entry.project.name} - ${entry.task.name}`;
      taskSummary[taskKey] = (taskSummary[taskKey] || 0) + entry.hours;

      // Daily summary
      dailySummary[entry.spent_date] =
        (dailySummary[entry.spent_date] || 0) + entry.hours;

      totalHours += entry.hours;
    });

    // Prepare data for AI analysis
    const timeData = {
      question: "Which project did I spend the most time on last week?",
      dateRange: `${fromDate} to ${toDate}`,
      totalEntries: entries.length,
      totalHours,
      entries: entries.map((entry) => ({
        project: entry.project.name,
        task: entry.task.name,
        hours: entry.hours,
        date: entry.spent_date,
        notes: entry.notes,
      })),
      projectSummary,
      taskSummary,
      dailySummary,
    };

    console.log("🤖 Asking AI to analyze your time data...\n");

    // Get AI analysis
    const aiResponse = await openaiService.generateTimeReport(timeData);

    console.log("🎯 AI Analysis Result:");
    console.log("=".repeat(50));
    console.log(aiResponse);
    console.log("=".repeat(50));

    // Also show raw data for verification
    console.log("\n📈 Raw Data Verification:");
    console.log("\nProject Hours (Last Week):");
    Object.entries(projectSummary)
      .sort(([, a], [, b]) => b - a)
      .forEach(([project, hours]) => {
        console.log(`  • ${project}: ${hours}h`);
      });

    console.log(`\nTotal Hours Last Week: ${totalHours}h`);
    console.log(`Total Days Worked: ${Object.keys(dailySummary).length}`);

    const topProject = Object.entries(projectSummary).sort(
      ([, a], [, b]) => b - a
    )[0];

    console.log(
      `\n✅ ANSWER: You spent the most time on "${topProject[0]}" with ${topProject[1]} hours last week.`
    );
  } catch (error) {
    console.error(
      "❌ Test failed:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  }
}

testTimeQuestionAnalysis();
