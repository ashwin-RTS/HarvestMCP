#!/usr/bin/env node

/**
 * Test script for the natural language time logging functionality
 */

import { createOpenAIService } from "./dist/openai-service.js";
import dotenv from "dotenv";

dotenv.config();

async function testNaturalLanguageProcessing() {
  console.log("🧪 Testing Natural Language Time Entry Processing...\n");

  const openaiService = createOpenAIService();

  const testDescriptions = [
    "Worked 3 hours on AI POC backend development yesterday",
    "Spent 2.5 hours debugging the authentication system for Open Ended project",
    "4 hours of frontend work on Sales Agent POC today",
    "Did 1.5h of DevOps work setting up CI/CD pipeline",
    "AI development for 6 hours on machine learning model training",
  ];

  for (const description of testDescriptions) {
    try {
      console.log(`📝 Input: "${description}"`);

      const parsed = await openaiService.processNaturalLanguageTimeEntry(
        description
      );

      console.log("✅ Parsed result:");
      console.log(`   Project: ${parsed.project_name}`);
      console.log(`   Task: ${parsed.task_name}`);
      console.log(`   Hours: ${parsed.hours}`);
      console.log(`   Notes: ${parsed.notes}`);
      console.log(`   Date: ${parsed.date || "today"}`);
      console.log();
    } catch (error) {
      console.error(
        `❌ Failed to parse: ${error instanceof Error ? error.message : error}`
      );
      console.log();
    }
  }

  // Test time summary generation
  console.log("📊 Testing time summary generation...\n");

  const mockEntries = [
    {
      project: { name: "AI POC" },
      task: { name: "AI Development" },
      hours: 3,
      notes: "ML model training",
    },
    {
      project: { name: "Open Ended" },
      task: { name: "Backend Development" },
      hours: 2,
      notes: "API work",
    },
    {
      project: { name: "AI POC" },
      task: { name: "Frontend Development" },
      hours: 1.5,
      notes: "UI updates",
    },
  ];

  try {
    const summary = await openaiService.summarizeTimeEntries(mockEntries);
    console.log("✅ AI Summary:");
    console.log(summary);
    console.log();
  } catch (error) {
    console.error(
      `❌ Failed to generate summary: ${
        error instanceof Error ? error.message : error
      }`
    );
  }

  console.log("🎉 Natural language processing tests completed!\n");

  console.log("💡 Usage Examples for Claude Desktop:");
  console.log('- "Log 3 hours to AI POC for machine learning work today"');
  console.log(
    '- "I spent 2 hours debugging the authentication system yesterday"'
  );
  console.log(
    '- "Worked on frontend development for 4 hours on the Sales Agent project"'
  );
  console.log('- "Did DevOps work for 1.5 hours setting up CI/CD"');
}

testNaturalLanguageProcessing().catch(console.error);
