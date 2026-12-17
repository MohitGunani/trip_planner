# TripSync

A year-round group trip planner for families and friends in India. Bring food rules, mobility needs, late starts and travel video research into a shared plan. Members can see compromises and vote before a new itinerary replaces the current one.

## Run locally

Use Node 22.12+ or 24, npm and Python 3.12. From the repository root on macOS or Linux run

```sh
cp .env.example .env
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m unittest discover -s backend
python backend/local.py
```

In another terminal from the root run

```sh
cd frontend
npm ci
npm run build
npm run dev
```

Open the URL printed by Vite. The dev server proxies /api to 127.0.0.1:8765. Leave both terminals running. To use the built bundle, serve it with a matching /api reverse proxy or set VITE_API_URL before building.

Select **Load Demo Family Trip** to create a new copy of backend/demoData.json as Anya. Vote for the café and apply the winner. Send “Actually keep budget under ₹12k and skip the temple”. Preview and apply. Try “Note: Lake Pichola boat ride at 11 AM”. Open a copied invite in a separate browser profile to join as another person. For a new trip, leave destination blank for the shortlist. Share copies the selected plan for WhatsApp.

The demo starts with a fictional YouTube example and prewritten analysis. Paste a real public link for the English/Hindi caption attempt. If blocked, resend a title or caption prefixed with **Note:**. Reels use supplied notes only. Video analysis is planning advice based on the supplied material. Check weather, roads, accessibility and prices independently.

## Architecture

```text
Amplify (React + Vite + Tailwind)
  → API Gateway HTTP API (POST JSON)
    → generatePlan       → room, cards, votes, versioned plans
    → analyzeChatChange  → chat, proposals, polls
    → analyzeVideoLink   → YouTube captions or user notes
          │
          ├── store.py → DynamoDB
          └── aiProvider.py → Amazon Bedrock Converse → Pydantic validation
```

The three entry points share app.py. A revision condition in a DynamoDB transaction protects against stale writes. Retry a conflicting action after the next refresh. Rooms refresh every four seconds while visible. Each proposal requests approval before regeneration. Ignoring a card update keeps the current itinerary, while the latest member preferences inform future generations. A tied poll requires another vote.

| Logical table | Partition key | Sort key | Contents |
|---|---|---|---|
| Trips | tripId | — | Metadata, decisions, revision |
| Members | tripId | memberId | Card and hashed session token |
| Messages | tripId | createdAt | Sequence-prefixed timestamp, type and payload |
| Itineraries | tripId | version (number) | Options, receipts, timestamp |

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| MOCK_AI | root .env | true enables deterministic local examples. SAM sets false |
| MODEL_ID | root .env or SAM ModelId | us.amazon.nova-lite-v1:0 |
| AWS_REGION | .env | us-east-1 for local Bedrock. Lambda supplies its region |
| VITE_API_URL | frontend/.env.local or Amplify build environment | /api locally by default. Deployed API base URL without trailing slash |
| Trips, Members, Messages, Itineraries | Lambda | Physical table names injected by SAM |
| LOCAL | local.py | Selects in-memory storage. Leave unset in AWS |

Local rooms disappear on server restart. Local simulation uses templates, keyword rules and illustrative fit scores. It records decisions and handles selected demo changes, with limited understanding of arbitrary requests. For live model testing locally, use AWS CLI SSO credentials with Bedrock access, export AWS_PROFILE and AWS_DEFAULT_REGION=us-east-1, and set MOCK_AI=false. Never put secrets in VITE variables. Only send data members consent to share.

## Deploy to AWS

Use an AWS account with billing enabled. API, hosting, storage, logs and model calls can incur charges. Install AWS CLI v2, SAM CLI and Docker. Configure a deployment profile using AWS IAM Identity Center. It needs access to deploy CloudFormation, package artifacts in S3, create IAM roles, Lambda functions, DynamoDB tables, API Gateway and Amplify hosting. Confirm the Nova Lite US inference profile is enabled and allowed by organization policies in the Bedrock console. The IAM policy in infra/template.json targets that model. Adjust both profile and foundation model permissions if changing models.

1. Push this source to your own Git repository, excluding local files. In Amplify Hosting choose **Create new app**, connect the repository and select the main branch. Use the root amplify.yml build specification. Keep the repository root as the app root. Copy the HTTPS branch origin with no trailing slash. The initial build has no backend yet.
2. Start Docker and run these commands at the root, replacing the profile and origin.

```sh
export AWS_PROFILE=tripsync
export AWS_DEFAULT_REGION=us-east-1
aws sso login --profile "$AWS_PROFILE"
aws sts get-caller-identity
aws bedrock get-inference-profile --inference-profile-identifier us.amazon.nova-lite-v1:0
sam validate --template-file infra/template.json
sam build --use-container --template-file infra/template.json
sam deploy --template-file .aws-sam/build/template.yaml --stack-name tripsync --resolve-s3 --capabilities CAPABILITY_IAM --parameter-overrides Origin=https://main.YOURAPP.amplifyapp.com
aws cloudformation describe-stacks --stack-name tripsync --query 'Stacks[0].Outputs'
```

3. Set Amplify Hosting **Environment variables** → VITE_API_URL to the ApiUrl output. Redeploy the branch. If using a custom domain, redeploy SAM with the new Origin for CORS.
4. Test a new trip with a short date range and then the seeded demo. For model failures check the profile, regional access, quotas and logs. Generation must complete within the 28-second Lambda budget. Retry with fewer days if needed. Cloud errors never silently switch to mock output.

### Verify for a three-minute demo

- **0:00–0:40** Open the seeded room. Show the four receipts, poll and version. Seed loading alone does not invoke Bedrock.
- **0:40–1:40** Send a budget change, accept it, then paste a video note. Show the new itinerary, Trip Check card and share summary.
- **1:40–2:15** In CloudFormation → tripsync → Resources, open each physical DynamoDB table. In Explore items query tripId using the displayed room code. Show the Messages payload and two Itineraries versions. Avoid displaying tokens or private member details.
- **2:15–2:55** Open each Lambda → Monitor → View CloudWatch logs. Show the latest START, Request status 200 and REPORT records. In CloudWatch Metrics check AWS/Bedrock Invocations for the model after metrics arrive. Lambda status alone does not prove model use.

### Boundaries and cleanup

This is a hackathon app. Anyone with an invite can join and view shared preferences. Same-tab tokens use sessionStorage. There is no account recovery. Limits are 10 days, 20 members and 250 messages per room. Room reads fetch full history. Before public use add identity and authorization controls, per-user quotas, retention/deletion rules, pagination and monitoring. CORS alone cannot prevent API abuse. Use sample data for the demo. Delete the Amplify app and run `sam delete --stack-name tripsync` when finished. This removes stack tables and trip data. Review remaining CloudWatch logs and S3 artifacts.

## AI Tools Used

OpenAI Codex generated the application code, UI styling, sample data, infrastructure, documentation and tests. OpenAI image generation created the Udaipur illustration. Amazon Bedrock Nova Lite is the configured runtime model for deployed planning and analysis. The offline simulation requires no model. No live AWS deployment is implied by the local verification.
