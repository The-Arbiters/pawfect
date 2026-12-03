# Pawfect Backend & Infrastructure

Serverless backend powered by **AWS Lambda (Node.js + TypeScript)**, **Amazon API Gateway**, and **AWS CDK v2**.

## Integrations
- **Amazon Cognito**: User pools & Role-Based Access Control (Pet Parent, Vet, Groomer, Sitter, Trainer, Merchant, Admin)
- **Amazon DynamoDB**: Primary data persistence
- **Amazon S3**: Pet photos, medical records, prescriptions, and product media
- **Amazon Bedrock**: AI Symptom Checker & AI Training Coach endpoints
- **Amazon SES**: Booking confirmations, prescription notices, and approval emails

## Directory Layout

```text
backend/
├── infra/              # AWS CDK v2 + TypeScript stacks
├── src/
│   ├── handlers/       # API Gateway -> Lambda entrypoints
│   ├── services/       # DynamoDB, S3, Bedrock, SES, Cognito clients
│   ├── middleware/     # Cognito JWT verification & RBAC guards
│   └── types/          # Shared TypeScript interfaces
└── .env.example        # Required environment variables
```
