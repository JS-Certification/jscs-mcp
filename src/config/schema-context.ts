/**
 * Business context layer — JSCS coaching certification business.
 * Custom annotations, glossary, relationships, and authority declarations.
 */

// ── Field Authority Overrides ──────────────────────────────────────────
// Annotations merged into Zoho field metadata when describe_module is called.

export interface FieldAnnotation {
  authoritative?: boolean;
  freshness?: string;
  business_note?: string;
  source?: string;
}

export const fieldAnnotations: Record<string, Record<string, FieldAnnotation>> = {
  Deals: {
    Amount: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Total deal value in base currency. Use this for revenue calculations on Closed Won deals.",
      source: "Zoho CRM",
    },
    Stage: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Deal stage. Key stages: Appointment Scheduled, Qualified to Buy, Presentation Scheduled, " +
        "Decision Maker Bought-In, Contract Sent, Deposit, Closed Won, Closed Lost. " +
        "Follow-up stages: Hot F/U (1-2 weeks), Warm F/U (3-4 weeks), Long Term F/U (2-4 months). " +
        "Also: No Show, Business Accelerator, Referral Submission.",
      source: "Zoho CRM",
    },
    Closing_Date: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Expected or actual close date. Use for time-based revenue queries.",
      source: "Zoho CRM",
    },
    Pipeline: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Pipelines: 'Sales' (main), 'Referral', 'Standard (Standard)'. Most activity is in Sales pipeline.",
      source: "Zoho CRM",
    },
    Type: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Deal type: 'JSCS Certification Program' (main product), 'Business Acclerator' (upsell), 'New Business', 'Existing Business'.",
      source: "Zoho CRM",
    },
    Payment_Plan: {
      authoritative: true,
      freshness: "real-time",
      business_note: "How the client pays: Full Pay, 2-Pay, 3-Pay, 4-Pay, 6-Pay, 8-Pay, Split Full Payment, Others.",
      source: "Zoho CRM",
    },
    Payment_Source: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Payment method: Credit Card (via Spiffy), Wire Transfer, Bank Transfer, Others.",
      source: "Zoho CRM",
    },
    Loss_Category: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Why the deal was lost. Key categories: Financial Decision, Bad Fit, No Decision Made, Failed Close, No Show, Timing Issues.",
      source: "Zoho CRM",
    },
    Set_Type: {
      authoritative: true,
      freshness: "real-time",
      business_note: "How the appointment was set: Inbound (self-booked), SDR (set by SDR), Self.",
      source: "Zoho CRM",
    },
    Score_Percentile: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Application score percentile carried over from the lead. " +
        "Buckets: 0-49 = 'SDR Set' (internal name UNQ/Unqualified), 50-64 = SAL, 65-100 = SQL.",
      source: "Zoho CRM",
    },
    Owner: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Deal Owner — the closer/EA responsible for this deal. Revenue attribution (SUM of Amount on Closed Won) " +
        "goes to Deal Owner, not Lead Owner. This is the authoritative field for closer performance and revenue reports.",
      source: "Zoho CRM",
    },
    SDR_Set: {
      authoritative: true,
      freshness: "real-time",
      business_note: "The SDR who set this appointment (user lookup).",
      source: "Zoho CRM",
    },
  },
  Leads: {
    Lead_Intake_Score: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Score Percentile (0-100) from application grading rubric. " +
        "0-49 = 'SDR Set' (internal name UNQ/Unqualified), 50-64 = SAL (books with SDR), 65-100 = SQL (books with Enrollment Adviser/closer). " +
        "This is the definitive grading field on the Leads module.",
      source: "Zoho CRM",
    },
    Score_Number: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Raw application score number (double). Use Lead_Intake_Score (Score Percentile) for lead qualification bucketing.",
      source: "Zoho CRM",
    },
    Lead_Stage: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Which team handles this lead: SDR, EA (Enrollment Adviser), Marketing, Affiliate, Contact Exists.",
      source: "Zoho CRM",
    },
    Lead_Status: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Current status in the sales process. Key statuses: New, New SDR Set, Attempted to Contact, " +
        "Contacted, Scheduled Appointment, Connected, No-show, No-Show 2, Canceled, Rescheduled, " +
        "Bad Timing, Not Qualified, Open Deal, Pre-Qualified, Junk Lead. " +
        "Appointment outcomes are: Connected (showed up), No-show (implicit — scheduled but not Connected/Canceled/Rescheduled), " +
        "Canceled, Rescheduled.",
      source: "Zoho CRM",
    },
    Lead_Temperature: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Lead temperature: Cold, Warm, Hot.",
      source: "Zoho CRM",
    },
    SDR_Set: {
      authoritative: true,
      freshness: "real-time",
      business_note: "The SDR assigned to or who set this lead's appointment (user lookup).",
      source: "Zoho CRM",
    },
    Bad_Lead_Reason: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Why a lead was marked bad: DNC Lead, Bad Contact Info, No Longer Interested, Brand Reputation, Financial.",
      source: "Zoho CRM",
    },
    Scheduled_Appointment_Date_Time: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Authoritative appointment time for this lead. Stored in the lead's local timezone. " +
        "Used as the time axis for appointment-based reporting. Convert to EST for standardized reports " +
        "by subtracting (5 + lead's GMT offset) hours.",
      source: "Zoho CRM",
    },
    Time_Zone: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Lead's timezone stored as a GMT offset string (e.g. 'GMT-5'). Used to convert " +
        "Scheduled_Appointment_Date_Time to EST for reporting.",
      source: "Zoho CRM",
    },
    Owner: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Lead Owner — the sales rep who takes the appointment call. For SAL leads (Score_Percentile 50-64): an SDR. " +
        "For SQL leads (Score_Percentile 65-100): an EA/closer. For <50: round-robined across SDRs. " +
        "Used as 'Sales Rep' in all appointment performance reports (show rate, close rate by rep).",
      source: "Zoho CRM",
    },
  },
  Form_Submissions: {
    Score_Percentile: {
      authoritative: true,
      freshness: "real-time",
      business_note:
        "Application score percentile (0-100). The original grading from the application form. " +
        "Buckets: 0-49 = 'SDR Set' (internal name UNQ), 50-64 = SAL, 65-100 = SQL. " +
        "This is the source-of-truth for grading. Only the latest submission per lead is canonical (MAX Created_Time).",
      source: "Zoho CRM",
    },
    Score_Number: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Raw application score number. Score_Percentile is the normalized version used for bucketing.",
      source: "Zoho CRM",
    },
    BUCKET: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Formula field that computes the qualification bucket from Score_Percentile.",
      source: "Zoho CRM",
    },
    Has_Money: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Whether the applicant indicated they have funds to invest.",
      source: "Zoho CRM",
    },
    Lead: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Lookup to Leads module. Used as join key for lead-to-application queries. Multiple submissions per lead possible — use latest (MAX Created_Time).",
      source: "Zoho CRM",
    },
    Deal: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Lookup to Deals module. Used as join key for deal-to-application queries.",
      source: "Zoho CRM",
    },
    Form_Source: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Source form name. Filter to 'Application' for grading/pipeline queries (not 'JSCS Application').",
      source: "Zoho CRM",
    },
    Created_Time: {
      authoritative: true,
      freshness: "real-time",
      business_note: "Submission timestamp. Used for deduplication — only the latest application per lead (MAX Created_Time) is used in reporting.",
      source: "Zoho CRM",
    },
  },
  Contacts: {
    Email: {
      authoritative: true,
      freshness: "real-time",
      source: "Zoho CRM",
    },
    Phone: {
      authoritative: true,
      freshness: "real-time",
      source: "Zoho CRM",
    },
  },
};

// ── Business Glossary ──────────────────────────────────────────────────

export const salesGlossary = `# JSCS Sales Business Glossary

JSCS sells a coaching certification program. The main product is the JSCS Certification Program, with a Business Accelerator upsell and a future downsell offer.

## Key Metrics

- **Revenue**: SUM(Amount) on Deals where Stage = 'Closed Won', grouped by Closing_Date. Attributed to Deal Owner (the closer), not Lead Owner.
- **Cash collected**: The Cash_Collected field on Leads (text — may need parsing). Represents actual cash received vs. total deal Amount.
- **Pipeline value**: Sum of Amount on Deals in active stages (Appointment Scheduled, Qualified to Buy, Presentation Scheduled, Decision Maker Bought-In, Contract Sent, Deposit). Excludes Closed Won, Closed Lost, and follow-up stages. Only 'JSCS Certification Program' deals (or NULL Type) are included.
- **Win rate**: Count of Closed Won / (Closed Won + Closed Lost + Closed Lost to Competition) deals in a period.
- **Average deal size**: Mean of Amount on Closed Won deals in a period.
- **Sales cycle length**: Average days between Created_Time and Closing_Date for Closed Won deals. Also check Sales_Cycle_Duration and Overall_Sales_Duration built-in fields.
- **Show rate**: Connected / (Total Appointments - Rescheduled - Canceled). Reschedules and cancels are excluded from the denominator. "Connected" = Lead_Status = 'Connected' or Deal Stage IS NOT NULL.
- **Close rate**: Closed Won / Connected. Calculated against shows (connected appointments) only, not total appointments.
- **No-show rate**: Appointments that were neither Connected, Canceled, nor Rescheduled, divided by Total Appointments. A no-show is implicit — any scheduled appointment without a Connected/Canceled/Rescheduled outcome.
- **Cancel rate**: Canceled / Total Appointments.
- **Reschedule rate**: Rescheduled / Total Appointments.
- **Forecast**: Amount x Probability for each open deal.

## Lead Qualification (Application Grading)

Applicants submit a form (Form_Submissions module) and are scored on a rubric:
- **Score_Percentile** is the definitive grading field (0-100).
- **SDR Set (internal name UNQ/Unqualified)**: Score_Percentile 0-49. Round-robined across SDRs. Reporting label is "SDR Set".
- **SAL (Sales Accepted Lead)**: Score_Percentile 50-64. Books immediately with an SDR.
- **SQL (Sales Qualified Lead)**: Score_Percentile 65-100. Books with an Enrollment Adviser (closer).

## Lead Flow

1. Applicant submits form → Form_Submissions record created
2. Lead graded by rubric → Score_Percentile set, Lead_Intake_Score on Lead updated
3. Lead_Stage assigned: SDR (for SAL), EA (for SQL), Marketing, Affiliate
4. Lead_Status progresses: New → New SDR Set → Attempted to Contact → Contacted → Scheduled Appointment → ...
5. Appointment outcome: Connected (goes to deal), No-show, Canceled, Rescheduled
6. Lead converts to Contact + Deal on enrollment

## Appointment & Connected Definition

- **Connected** means the prospect showed up to their appointment. Defined as: Lead_Status = 'Connected' OR a Deal Stage IS NOT NULL (having a deal implies they showed).
- Appointment outcomes are mutually exclusive: Connected, Canceled, Rescheduled, or No-show (implicit — any scheduled appointment without one of the other three outcomes).
- **Scheduled_Appointment_Date_Time** on Leads is the authoritative appointment time.
- Appointments are stored in the lead's local timezone (Time_Zone field, e.g. 'GMT-5') but converted to EST for standardized reporting. Conversion: subtract (5 + lead's GMT offset) hours to get EST.

## Reporting Dimensions & Attribution

- **Show/close performance** is tracked per Sales Rep (Lead Owner) + Bucket + Date. Lead Owner is whoever takes the call — SDR for SAL/<50, EA for SQL.
- **Revenue** is tracked per Deal Owner (closer) + Bucket + Closing Date. Deal Owner is authoritative for closer/revenue attribution.
- These are the primary slicing dimensions for all KPI reports.

## Form_Submissions Deduplication

- Only the **latest application** per lead is used in reporting (MAX Created_Time grouped by Lead).
- Filter: Form_Source = 'Application' (not 'JSCS Application').
- Only 'JSCS Certification Program' deals (or NULL Type) are included in pipeline reports.

## Deal Stages (Sales Pipeline)

Active stages: Appointment Scheduled → Qualified to Buy → Presentation Scheduled → Decision Maker Bought-In → Contract Sent → Deposit → Closed Won
Follow-up stages: Hot F/U (1-2 weeks), Warm F/U (3-4 weeks), Long Term F/U (2-4 months)
Terminal stages: Closed Won, Closed Lost, Closed Lost to Competition
Other: No Show, Business Accelerator, Referral Submission

## Pipelines

- **Sales**: Main enrollment pipeline
- **Referral**: Referral-sourced deals
- **Standard**: Legacy/default pipeline

## Products

- **JSCS Certification Program**: Main product
- **Business Accelerator**: Upsell/premium offer
- Future downsell offer (not yet in system)

## Payment

- Payment plans: Full Pay, 2-Pay, 3-Pay, 4-Pay, 6-Pay, 8-Pay
- Payment sources: Credit Card (via Spiffy), Wire Transfer, Bank Transfer
- Affirm financing available (Affirm_Approved field on Deals)

## Referrals

- Deals track referral data: Referred_By (lookup), Ambassador fields, Referral_Eligible, Referral_Paid, Referral_Paid_Date
- Leads also have Referred_By and Referral_Date fields
`;

// ── Entity Relationships ───────────────────────────────────────────────

export const entityRelationships = `# Entity Relationships

## Core Flow
- Form_Submissions → Lead (via Lead lookup) — application creates/updates a lead
- Form_Submissions → Contact (via Contact lookup) — if contact already exists
- Form_Submissions → Deal (via Deal lookup) — linked to resulting deal
- Lead converts_to → Contact + Account + Deal (on enrollment)

## Module Relationships
- Account has_many → Contacts (via Account_Name lookup on Contact)
- Account has_many → Deals (via Account_Name lookup on Deal)
- Contact has_many → Deals (via Contact_Name lookup on Deal)
- Deal belongs_to → Contact (via Contact_Name lookup)
- Deal has_many → Products (via Product_Information subform / Product_Details related list)
- Deal has_many → JSCS_Payments (custom module, likely linked by deal)
- Lead has_many → Form_Submissions (via Lead lookup on Form_Submissions)
- Activity (Task/Call/Event) belongs_to → Contact (Who_Id) and Deal/Account (What_Id)

## Custom Modules
- **Cohorts**: Certification cohort groups (Deals have Eligible_Cohort field)
- **Program_Progresses**: Student progress tracking through the program
- **JSCS_Payments**: Payment records linked to deals
- **Bookings**: Appointment/booking records
- **Aloware_Call_Summaries**: Call tracking data from Aloware phone system
- **Lead_Status_History**: Historical log of lead status changes
- **Lead_Submissions**: Lead submission tracking
- **Affiliate_Leads**: Affiliate-sourced lead tracking
`;

// ── Authority Declarations ─────────────────────────────────────────────

export const authorityDeclarations = `# Data Authority Declarations

- **Deal Amount & Stage**: Zoho CRM Deals module is authoritative (real-time).
- **Contact info**: Zoho CRM Contacts module is authoritative for email, phone, name.
- **Lead grading**: Form_Submissions.Score_Percentile is the original source. Lead_Intake_Score on Leads is a copy. Both are authoritative. Only the latest submission per lead is canonical (MAX Created_Time, filtered to Form_Source = 'Application').
- **Lead status & stage**: Zoho CRM Leads module is authoritative (real-time).
- **Appointment outcomes**: Lead_Status is authoritative. Values: Connected (showed up), Canceled, Rescheduled. Any scheduled appointment without one of these = no-show (implicit).
- **Sales rep performance**: Leads.Owner (Lead Owner) is authoritative for appointment-taker attribution. Could be SDR (for SAL/<50 leads) or EA (for SQL leads). Show rate and close rate are tracked per Lead Owner.
- **Closer / revenue performance**: Deals.Owner (Deal Owner) is authoritative for closer and revenue attribution. Revenue = SUM(Amount) on Closed Won, grouped by Deal Owner.
- **Payment data**: Zoho CRM Deals (Payment_Plan, Payment_Source, Affirm_Approved) and JSCS_Payments module.
- **Call data**: Aloware_Call_Summaries module is authoritative for call tracking.
- **UTM / attribution**: Tracked on Leads via UTM fields (UTM_Source, UTM_Medium, UTM_Campaign, etc.). Both original and latest values stored.
- **General rule**: All data lives in Zoho CRM. If a field exists on multiple modules (e.g., Score_Percentile on both Form_Submissions and Deals), prefer the Form_Submissions value as the original source.
`;
