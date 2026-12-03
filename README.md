# Pawfect — Pet Management System

A full-stack serverless pet care and marketplace platform built on AWS.

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js + TypeScript, Material UI (MUI), hosted on **AWS Amplify** |
| **Backend & API** | **AWS Lambda** (Node.js + TypeScript) via **Amazon API Gateway** |
| **AI & Notifications** | **Amazon Bedrock** (AI Symptom Checker & Training Coach), **Amazon SES** (transactional emails) |
| **Authentication** | **Amazon Cognito** with Role-Based Access Control (RBAC) |
| **Database** | **Amazon DynamoDB** |
| **File Storage** | **Amazon S3** |
| **Infrastructure as Code** | **AWS CDK v2** + TypeScript |

## Repository Structure

```text
pawfect/
├── frontend/    # Next.js + TypeScript web application (AWS Amplify)
├── backend/     # AWS Lambda handlers, services (Bedrock, SES, S3, Cognito), & AWS CDK v2 stacks
├── database/    # Amazon DynamoDB table schemas, GSI definitions, and seed scripts
├── docs/        # Architecture diagrams, API contracts, and project documentation
└── README.md
```

## Quick Start

### Frontend

```bash
cd frontend
npm install
npm run dev
```

See [frontend/README.md](./frontend/README.md), [backend/README.md](./backend/README.md), [database/README.md](./database/README.md), and [docs/README.md](./docs/README.md) for layer-specific setup details.
