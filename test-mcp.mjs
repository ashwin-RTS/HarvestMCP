#!/usr/bin/env node

/**
 * Simple test script to verify MCP server functionality
 * This script simulates basic MCP communication to test our tools
 */

import { HarvestClient } from "./dist/harvest-client.js";
import dotenv from "dotenv";

dotenv.config();

async function testHarvestMCP() {
  console.log("🧪 Testing Harvest MCP Server Components...\n");

  try {
    // Initialize Harvest client
    const client = new HarvestClient(
      process.env.HARVEST_ACCOUNT_ID,
      process.env.HARVEST_ACCESS_TOKEN
    );

    // Test 1: Get user profile
    console.log("1️⃣ Testing user profile...");
    const user = await client.getCurrentUser();
    console.log(
      `✅ User: ${user.first_name} ${user.last_name} (${user.email})\n`
    );

    // Test 2: Get projects
    console.log("2️⃣ Testing project list...");
    const projects = await client.getProjects();
    console.log(`✅ Found ${projects.length} projects:`);
    projects.slice(0, 3).forEach((p) => {
      console.log(`   - ${p.name} (Client: ${p.client?.name || "Unknown"})`);
    });
    if (projects.length > 3)
      console.log(`   ... and ${projects.length - 3} more`);
    console.log();

    // Debug: Let's see the structure of the first project
    if (projects.length > 0) {
      console.log(
        "📋 First project structure:",
        JSON.stringify(projects[0], null, 2)
      );
    }

    // Test 3: Get tasks for first project
    if (projects.length > 0) {
      console.log("3️⃣ Testing task list...");
      const tasks = await client.getTasks(projects[0].id);
      console.log(`✅ Found ${tasks.length} tasks for "${projects[0].name}":`);
      tasks.slice(0, 3).forEach((t) => console.log(`   - ${t.name}`));
      if (tasks.length > 3) console.log(`   ... and ${tasks.length - 3} more`);
      console.log();
    }

    // Test 4: Get recent time entries
    console.log("4️⃣ Testing time entries...");
    const today = new Date().toISOString().split("T")[0];
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];
    const entries = await client.getTimeEntries(weekAgo, today);
    console.log(`✅ Found ${entries.length} time entries in the last week`);
    if (entries.length > 0) {
      const totalHours = entries.reduce((sum, entry) => sum + entry.hours, 0);
      console.log(`   Total hours: ${totalHours}h`);
      console.log(
        `   Latest entry: ${entries[0].project.name} - ${entries[0].task.name} (${entries[0].hours}h)`
      );
    }
    console.log();

    console.log(
      "🎉 All tests passed! Your Harvest MCP server is ready to use.\n"
    );

    console.log("📋 Next steps:");
    console.log("1. Build the MCP server: npm run build");
    console.log("2. Configure Claude Desktop with the provided configuration");
    console.log(
      "3. Start using natural language commands to manage your timesheet!"
    );
  } catch (error) {
    console.error(
      "❌ Test failed:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  }
}

testHarvestMCP();
