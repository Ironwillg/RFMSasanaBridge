import { db } from "../server/db";
import { jobTypes } from "../shared/schema";

export async function initializeJobTypes() {
  const defaultJobTypes = [
    {
      code: "L",
      name: "LVP/Laminate",
      description: "Luxury Vinyl Plank and Laminate flooring installation",
      defaultDueDateOffset: 2,
      requiresPrewalk: true,
      prewalkDaysInAdvance: 7,
      prewalkTaskTemplate: "Pre-walk for LVP/Laminate at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "Inspect subfloor condition, verify room measurements, check for moisture issues, and confirm installation readiness for LVP/Laminate flooring.",
      prewalkEstimatedDuration: 30,
      isActive: true,
    },
    {
      code: "V",
      name: "Sheet Vinyl",
      description: "Sheet vinyl flooring installation",
      defaultDueDateOffset: 2,
      requiresPrewalk: true,
      prewalkDaysInAdvance: 5,
      prewalkTaskTemplate: "Pre-walk for Sheet Vinyl at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "Check subfloor smoothness, verify room dimensions, inspect for imperfections that could telegraph through vinyl, and confirm surface preparation requirements.",
      prewalkEstimatedDuration: 25,
      isActive: true,
    },
    {
      code: "W",
      name: "Wood",
      description: "Hardwood flooring installation",
      defaultDueDateOffset: 3,
      requiresPrewalk: true,
      prewalkDaysInAdvance: 10,
      prewalkTaskTemplate: "Pre-walk for Hardwood at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "Assess subfloor condition and levelness, check moisture levels, verify HVAC operation, confirm acclimation space, and inspect for structural issues.",
      prewalkEstimatedDuration: 45,
      isActive: true,
    },
    {
      code: "C",
      name: "Carpet",
      description: "Carpet installation",
      defaultDueDateOffset: 1,
      requiresPrewalk: true,
      prewalkDaysInAdvance: 3,
      prewalkTaskTemplate: "Pre-walk for Carpet at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "Inspect subfloor for squeaks, check room measurements, verify tack strip requirements, and confirm stairs and transitions.",
      prewalkEstimatedDuration: 20,
      isActive: true,
    },
    {
      code: "T",
      name: "Tile",
      description: "Tile flooring installation",
      defaultDueDateOffset: 3,
      requiresPrewalk: true,
      prewalkDaysInAdvance: 14,
      prewalkTaskTemplate: "Pre-walk for Tile at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "Verify subfloor condition and levelness, check for proper slope in wet areas, confirm waterproofing requirements, and assess layout considerations.",
      prewalkEstimatedDuration: 40,
      isActive: true,
    },
    {
      code: "B",
      name: "Backsplash",
      description: "Backsplash tile installation",
      defaultDueDateOffset: 1,
      requiresPrewalk: true,
      prewalkDaysInAdvance: 5,
      prewalkTaskTemplate: "Pre-walk for Backsplash at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "Check wall condition, verify electrical outlet locations, confirm countertop installation completion, and assess tile layout requirements.",
      prewalkEstimatedDuration: 20,
      isActive: true,
    },
  ];

  const results = [];
  for (const jobType of defaultJobTypes) {
    try {
      // Check if job type already exists
      const existing = await db.query.jobTypes.findFirst({
        where: (jobTypes, { eq }) => eq(jobTypes.code, jobType.code),
      });

      if (!existing) {
        const [created] = await db.insert(jobTypes).values(jobType).returning();
        results.push({ action: 'created', jobType: created });
        console.log(`✓ Created job type: ${jobType.code} - ${jobType.name}`);
      } else {
        results.push({ action: 'exists', jobType: existing });
        console.log(`- Job type already exists: ${jobType.code} - ${jobType.name}`);
      }
    } catch (error) {
      console.error(`✗ Failed to create job type ${jobType.code}:`, error);
      results.push({ action: 'error', jobType, error });
    }
  }

  return results;
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initializeJobTypes()
    .then((results) => {
      console.log(`\n📊 Summary:`);
      console.log(`Created: ${results.filter(r => r.action === 'created').length}`);
      console.log(`Already exists: ${results.filter(r => r.action === 'exists').length}`);
      console.log(`Errors: ${results.filter(r => r.action === 'error').length}`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('Failed to initialize job types:', error);
      process.exit(1);
    });
}