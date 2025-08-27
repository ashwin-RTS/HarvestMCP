#!/usr/bin/env node

import { HarvestClient } from "./dist/harvest-client.js";
import dotenv from "dotenv";

dotenv.config();

async function checkTasks() {
  const client = new HarvestClient(
    process.env.HARVEST_ACCOUNT_ID,
    process.env.HARVEST_ACCESS_TOKEN
  );

  try {
    console.log("🔍 Checking available tasks for AI POC project...\n");

    const projects = await client.getProjects();
    const aiProject = projects.find((p) => p.name.includes("AI POC"));

    if (aiProject) {
      console.log(`📋 Project: ${aiProject.name} (ID: ${aiProject.id})`);
      const tasks = await client.getTasks(aiProject.id);
      console.log("\n✅ Available tasks:");
      tasks.forEach((task) => {
        console.log(
          `  • ${task.name} (ID: ${task.id}) - ${
            task.is_active ? "Active" : "Inactive"
          }`
        );
      });

      console.log("\n🔍 Task name variations for matching:");
      tasks.forEach((task) => {
        console.log(
          `  • "${task.name}" could match: backend, back-end, development`
        );
      });
    } else {
      console.log("❌ AI POC project not found");
      console.log("Available projects:");
      projects.forEach((p) => console.log(`  • ${p.name}`));
    }
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

checkTasks();
