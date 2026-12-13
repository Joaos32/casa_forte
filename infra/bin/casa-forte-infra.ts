#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { CasaForteTravelStack } from "../lib/casa-forte-travel-stack.js";

const app = new cdk.App();

const stage = app.node.tryGetContext("stage") ?? "dev";
const allowedOrigins = app.node.tryGetContext("allowedOrigins") ?? ["*"];
const requireDocumentReview = app.node.tryGetContext("requireDocumentReview") === true ||
  app.node.tryGetContext("requireDocumentReview") === "true";

new CasaForteTravelStack(app, `CasaForteTravel-${stage}`, {
  stage,
  allowedOrigins,
  requireDocumentReview,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? "us-east-1"
  }
});
