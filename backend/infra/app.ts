#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { PawfectStack } from './pawfect-stack';

const app = new cdk.App();

new PawfectStack(app, 'PawfectBackendStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'ap-southeast-2',
  },
});
