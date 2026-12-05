# CampusFind College Lost and Found Portal

Seventh-semester B.Tech Computer Science group project

## Abstract

Students who lose belongings on campus often need to check several buildings, security desks, and message groups. CampusFind brings these reports into one searchable portal. Students can post a lost or found item with its location, date, description, and optional photograph. Other students can search reports and submit ownership evidence privately to a finder. The finder can accept or reject the claim, give pickup instructions, and record the completed handoff. Administrators can review activity, moderate reports, and manage student accounts. The application uses a React frontend, an Express REST API, and a MongoDB replica set for consistent updates to claims, reports, and notifications.

## Software requirements specification

### Scope and actors

| Actor | Responsibilities |
| --- | --- |
| Visitor | Read campus reports, filter results, view report details, and sign in or register. |
| Student | Publish and manage reports, request a return, review claims as the finder, and read notifications. |
| Administrator | View user, item, and claim records, remove student accounts and reports, and review statistics. |

The portal handles report discovery, ownership verification through claim messages, and recording outcomes. The actual handoff takes place on campus. College enrollment is approximated by the institution's allowed email domain and a unique roll number.

### Functional requirements

| ID | Requirement |
| --- | --- |
| FR-01 | Register student accounts with name, allowed college email, unique roll number, and valid password. Sign in and sign out with a revocable JWT-backed session. |
| FR-02 | Create, edit, recover, and delete reports subject to role and record-ownership checks. |
| FR-03 | Store an optional JPG, PNG, or WebP file up to 5 MB, with a generated storage name. |
| FR-04 | Search reports by keyword and filter by category, type, location, date, and status. Sort and paginate results. |
| FR-05 | Display report photographs and public descriptions with a claim action for eligible found reports. |
| FR-06 | Record one claim per student per found item with a message, proof, and identifying details. |
| FR-07 | Let the finder accept or reject pending requests, save a pickup note, and close an accepted claim after return. |
| FR-08 | Mark returned items as recovered, prevent new claims, and record notifications for relevant transitions. |
| FR-09 | Show students their report totals, recovery totals, submitted claims, and received claims. |
| FR-10 | Let administrators moderate users and reports, inspect claims, and view aggregate statistics. |

### Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-01 | Support phone, tablet, and desktop layouts with labeled fields, readable status indicators, and keyboard-operable actions. |
| NFR-02 | Validate requests in the API, hash passwords with bcrypt, and expose email or claim details only in authorized views. |
| NFR-03 | Preserve claim and item status consistency during concurrent decisions, deletion, and recovery. |
| NFR-04 | Provide loading, retry, empty, validation, success, and confirmation states. |
| NFR-05 | Provide reproducible dependency installs, seed data, API tests, and a production build command. |
| NFR-06 | Use standard API calls and locally usable storage to keep setup simple for a college demonstration. |

## Use case diagram

```mermaid
flowchart LR
    Visitor([Visitor])
    Student([Student])
    Admin([Administrator])

    subgraph CampusFind
      Browse([Search and view reports])
      Auth([Register or sign in])
      Reports([Create and manage own reports])
      Claim([Submit and track claims])
      Review([Review received claims])
      Return([Record item recovery])
      Read([Read notifications])
      Moderate([Moderate users and reports])
      Monitor([Monitor claims and statistics])
    end

    Visitor --- Browse
    Visitor --- Auth
    Student --- Browse
    Student --- Auth
    Student --- Reports
    Student --- Claim
    Student --- Review
    Student --- Return
    Student --- Read
    Admin --- Auth
    Admin --- Moderate
    Admin --- Monitor
```

## Level 0 data flow

```mermaid
flowchart LR
    Visitor[Visitor]
    Student[Student]
    Admin[Administrator]
    System(("CampusFind portal"))

    Visitor -->|"Keywords and filters"| System
    System -->|"Matching reports and public item details"| Visitor
    Student -->|"Account details, reports, photos, and claim updates"| System
    System -->|"Session, report views, claim outcomes, and notifications"| Student
    Admin -->|"Moderation commands and statistics queries"| System
    System -->|"Account, report, claim, and statistics views"| Admin
```

## Level 1 data flow

```mermaid
flowchart LR
    Visitor[Visitor]
    Student[Student]
    Admin[Administrator]
    Accounts(("1.0 Authenticate accounts"))
    Reports(("2.0 Manage and search reports"))
    Claims(("3.0 Submit and review claims"))
    Updates(("4.0 Read notifications"))
    Moderate(("5.0 Moderate and summarize"))
    Users[("Users")]
    Items[("Items")]
    ClaimStore[("Claims")]
    Notices[("Notifications")]
    Photos[("Local or cloud photos")]

    Student <-->|"Credentials and session"| Accounts
    Admin <-->|"Credentials and session"| Accounts
    Accounts <-->|"Identity, hash, role, and session records"| Users
    Visitor <-->|"Criteria and public results"| Reports
    Student <-->|"Report fields and status"| Reports
    Reports <-->|"Search, reports, and recovery"| Items
    Reports <-->|"Photo files and locations"| Photos
    Reports -->|"Close claims on recovery"| ClaimStore
    Reports -->|"Recovery notices"| Notices
    Student <-->|"Ownership proof, decisions, and pickup note"| Claims
    Claims <-->|"Claim eligibility and recovery status"| Items
    Claims <-->|"Claim records and status"| ClaimStore
    Claims -->|"Claim notices"| Notices
    Student <-->|"Unread and read state"| Updates
    Updates <-->|"Fetch and mark read"| Notices
    Admin <-->|"Statistics and moderation results"| Moderate
    Moderate <-->|"Account moderation"| Users
    Moderate <-->|"Report moderation"| Items
    Moderate <-->|"Claim monitoring and cleanup"| ClaimStore
    Moderate -->|"Account notification cleanup"| Notices
    Moderate -->|"Remove stored photos"| Photos
```

## Entity relationship diagram

```mermaid
erDiagram
    USER ||--o{ ITEM : reports
    USER ||--o{ CLAIM : submits
    USER ||--o{ NOTIFICATION : receives
    ITEM ||--o{ CLAIM : receives

    USER {
        objectId id PK
        string name
        string email UK
        string rollNumber UK
        string passwordHash
        string role
        datetime createdAt
    }
    ITEM {
        objectId id PK
        objectId userId FK
        string title
        string description
        string category
        string type
        string imageUrl
        string location
        date itemDate
        string status
        objectId acceptedClaimId FK
        datetime createdAt
        datetime updatedAt
    }
    CLAIM {
        objectId id PK
        objectId itemId FK
        objectId claimantId FK
        string message
        string ownershipProof
        string identifyingCharacteristics
        string handoffNote
        string status
        datetime createdAt
        datetime updatedAt
    }
    NOTIFICATION {
        objectId id PK
        objectId userId FK
        string message
        boolean isRead
        datetime createdAt
    }
```

The application links documents using MongoDB ObjectIds. An optional accepted claim on an item identifies the selected claim. The claim's composite unique index uses `itemId` and `claimantId`. The user also stores a bounded list of active session IDs with expiry. Storage keys and item revision counters are internal fields.

## System architecture diagram

```mermaid
flowchart TB
    Browser["Browser"]
    React["React pages, layouts, and protected routes"]
    Axios["Axios API client and session context"]
    Express["Express REST router"]
    Auth["JWT, role checks, validation, and rate limits"]
    Logic["Accounts, reports, claims, notifications, and administration"]
    Mongo[("MongoDB replica set with Mongoose")]
    Image["Multer and image storage service"]
    Disk[("Local files")]
    Cloud["Cloudinary"]

    Browser --> React --> Axios --> Express --> Auth --> Logic
    Logic --> Mongo
    Logic --> Image
    Image --> Disk
    Image --> Cloud
```

### Important implementation flows

**Registration and session.** The API normalizes email and roll number, checks the configured domain, stores the bcrypt hash, and creates a server-side session ID. It signs a JWT containing that ID and an expiry. Express checks both the token and the user session on protected routes. Logging out removes the session ID.

**Posting a report.** Multer accepts one image in a bounded upload. The storage service checks the claimed image type against its signature, assigns a random filename or cloud ID, and returns a URL. The authenticated user's ObjectId becomes the owner of the report. A failed database write triggers best-effort cleanup of the newly stored image.

**Claim review and return.** The API verifies the report type, status, student identity, and ownership before applying a transition. A transactional update to the parent item coordinates competing reviews. Accepting one claim rejects the remaining pending claims and notifies the claimants. Marking the item as returned completes the accepted claim, recovers the item, and creates notifications in the same transaction.

**Moderation.** Administrators can remove student accounts and reports. Associated records are deleted transactionally. If the removed student held an accepted claim on an open found report, the item can accept other claims again.

## Testing methodology and test cases

The automated integration suite sends HTTP requests to Express against a dedicated MongoDB replica-set database. Tests verify response codes, stored state, privacy, and related changes across collections. Concurrent requests exercise the unique-claim constraint and competition between two acceptance decisions. The production Vite build verifies imports and asset generation. Browser checks use the seeded development environment and separate test accounts to exercise the UI.

| Test | Steps | Expected result |
| --- | --- | --- |
| T01 | Register with a college email, then use it with a different account. | Registration succeeds once and the duplicate is rejected. |
| T02 | Sign in, request the account profile, sign out, then try the previous token. | Profile is available while signed in. The revoked token returns 401. |
| T03 | Upload a valid JPEG, then submit a mismatched image and a file over 5 MB. | Valid upload is stored and served. Invalid uploads return 400. |
| T04 | Find a report using keyword, category, location, date, and status. | Only records satisfying all supplied filters are returned in the selected order. |
| T05 | Attempt to edit, delete, or recover another student's report. | All attempts return 403. |
| T06 | Submit two requests concurrently for the same student and item. | One request succeeds, the duplicate returns 409. |
| T07 | Submit competing acceptance decisions as the finder. | One claim is accepted and the other is rejected. |
| T08 | Open a claim as the claimant, then attempt to change its status. | Claimant can read the claim. Only the finder can change it. |
| T09 | Complete an accepted claim, then try to claim the report again. | Claim becomes completed, report becomes recovered, and a new claim returns 409. |
| T10 | Load a notification and mark it read from two accounts. | Only the recipient can update the read state. |
| T11 | Sign in as an administrator and remove a report or student. | Linked records are cleaned up. The deleted report and removed account are inaccessible. |
| T12 | Re-run the seed against the same demo database. | Fixed sample records are not duplicated and existing edits are preserved. |
| T13 | Open the public and protected pages on desktop and phone-sized viewports. | Navigation adapts to the viewport, and signed-out users are directed to sign in for protected pages. |

## Conclusion

CampusFind provides a single place to search for missing belongings and gives students a private way to verify ownership with the finder. The project demonstrates full-stack development, one-to-many relationships in MongoDB, role-based authorization, image upload handling, and a transactional workflow for claims and item recovery. Campus SSO, verified enrollment, stronger photo processing, and paginated moderation are practical extensions.

See [viva questions and answers](VIVA.md) and the [installation and deployment guide](../README.md).
