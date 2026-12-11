# n8n-nodes-relaticle

This package adds [Relaticle](https://relaticle.com) to your n8n workflows. Relaticle is an open-source CRM for companies, people, opportunities, tasks and notes. It runs on Relaticle Cloud or on your own server.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Trigger](#trigger)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation, and install `n8n-nodes-relaticle`.

## Operations

The **Relaticle** node works on five records: Company, Person, Opportunity, Task and Note.

| Operation | Company | Person | Opportunity | Task | Note |
|---|---|---|---|---|---|
| Create | yes | yes | yes | yes | yes |
| Create or Update | yes | yes | | | |
| Get | yes | yes | yes | yes | yes |
| Get Many | yes | yes | yes | yes | yes |
| Update | yes | yes | yes | yes | yes |
| Delete | yes | yes | yes | yes | yes |

- **Create or Update** finds the record by a custom attribute marked unique, such as `domains` on a company or `emails` on a person. It updates that record, or creates one when nothing matches.
- **Get Many** can filter by name or title, by created or updated time, and can sort. It returns up to the limit you set, or every record with Return All.
- Links between records take IDs: the company of a person, the company and point of contact of an opportunity, and the companies, people, opportunities and assignees of a task or note. Separate several IDs with commas.
- **Custom Attributes (JSON)** sets any custom attribute by its code, for example `{"job_title": "CTO", "emails": ["ada@example.com"]}`. The [REST API reference](https://relaticle.com/developers/rest-api) lists the value format of each attribute type.

Each record comes back as one flat item: `id`, its fields, `created_at`, `updated_at` and `custom_attributes`.

## Trigger

The **Relaticle Trigger** node starts a workflow when a record is created, or when it is created or updated. It checks Relaticle on the schedule you set in the node. On its first check it notes the newest record and starts from there, so existing records do not start the workflow.

## Credentials

1. In Relaticle, open **Settings > Access Tokens** and create a token for the workspace you want n8n to reach.
2. Give it the permissions the workflow needs: `read` for Get, Get Many and the trigger, `create`, `update` or `delete` for the matching operations.
3. In n8n, create a **Relaticle API** credential and paste the token.
4. Keep the API URL at `https://api.relaticle.com` for Relaticle Cloud. For a self-hosted install, enter your app URL followed by `/api`, such as `https://crm.example.com/api`.

A token reaches one workspace, and every request only sees that workspace's records.

## Compatibility

This node needs n8n 2.46.1 or later.

## Usage

To find a record ID, use Get Many with a name filter, or copy the ID from a trigger item. To find custom attribute codes, open **Settings > Custom attributes** in Relaticle.

## Resources

* [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
* [Relaticle REST API](https://relaticle.com/developers/rest-api)
* [Relaticle on GitHub](https://github.com/relaticle/relaticle)
