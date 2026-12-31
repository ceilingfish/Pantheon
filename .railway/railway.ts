import {
  defineRailway,
  github,
  postgres,
  preserve,
  project,
  service,
} from "railway/iac";

// Everything in the Railway project. Removing a resource from this file deletes
// it on the next `pnpm railway:apply`, including the database and its data.
export default defineRailway(() => {
  const db = postgres("Postgres");

  // Named after the GitHub repository. Renaming it here would replace the service.
  const app = service("Patheon", {
    source: github("ceilingfish/Patheon", { branch: "feature/railway" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    // Runs in its own container from the new image. If it fails, the deploy
    // stops and the previous version stays up.
    preDeploy: "node scripts/migrate.mts",
    healthcheck: "/health",
    healthcheckTimeout: 120,
    env: {
      DATABASE_URL: db.env.DATABASE_URL,
      // Set in Railway, so they stay out of the repository.
      OPENROUTER_API_KEY: preserve(),
      PASSCODE: preserve(),
    },
  });

  return project("Patheon", { resources: [db, app] });
});
