# 30 CampusFind viva questions and answers

1. **What problem does CampusFind solve?**

   Campus reports are often scattered across buildings and chat groups. CampusFind makes them searchable and gives students a way to prove ownership privately.

2. **Who are the main actors?**

   Visitors browse public reports, students manage reports and claims, and administrators moderate records and view statistics.

3. **Why did you choose React and Vite?**

   React lets us reuse components for cards, forms, and loading states. Vite serves the development app with hot updates and produces the static production build.

4. **What does React Router do?**

   It matches browser URLs to pages, handles navigation, and redirects users who try to enter protected views without the required role.

5. **What does Tailwind CSS do in this application?**

   It provides utility classes for layout and spacing. The stylesheet defines the shared colors, component styles, and responsive breakpoints.

6. **What does Axios do?**

   Axios sends HTTP requests to the Express API. An interceptor attaches the signed-in user's bearer token and handles an invalid session response.

7. **How is the backend organized?**

   Routes map URLs to handlers. Middleware checks common request requirements. Controllers implement endpoint behavior and use services and Mongoose models to work with data.

8. **Why did you use MongoDB with Mongoose?**

   MongoDB stores related application documents, and Mongoose gives them explicit schemas, validation, indexes, and query methods.

9. **Which collections does the project use?**

   Users, Items, Claims, and Notifications. An optional accepted-claim reference and internal session data are stored on the related records.

10. **How do the documents relate to each other?**

    A report references the student who posted it. A claim references its report and claimant. A notification references its recipient.

11. **What is an ObjectId?**

    It is MongoDB's common identifier type. CampusFind uses ObjectId fields to reference related documents across its collections.

12. **What is the difference between authentication and authorization?**

    Authentication identifies the signed-in account. Authorization checks whether that account has the role and record ownership required for the requested action.

13. **How does student registration work?**

    The API validates the supplied fields, normalizes the email and roll number, verifies the allowed email domain, hashes the password, and creates a student account.

14. **Why use bcrypt?**

    bcrypt salts each password hash and makes guesses deliberately expensive. At sign-in the API compares the password against the stored hash.

15. **What does the JWT contain?**

    It contains a subject identifying the user, a session ID, an issuer, and an expiry. Its signature lets the server check whether it was issued by CampusFind.

16. **How does logout revoke a JWT session?**

    The backend removes the JWT's session ID from the user's record. Requests with the old token then fail the server-side session check.

17. **What stops a student from editing someone else's report?**

    The API compares the authenticated user's ObjectId with the report's owner and rejects mismatches with HTTP 403.

18. **How does the search work?**

    It escapes the keyword and matches it case-insensitively against report title, description, category, and location. Additional filters apply to the same database query.

19. **What is the difference between the item date and the reported date?**

    The item date is when the student lost or found the object. The reported date is when the record was created in CampusFind.

20. **How does image upload work?**

    Multer parses multipart form data, limits size and count, and passes the file to a storage service. That service checks the file signature and returns the image URL.

21. **How do you prevent duplicate claims?**

    The API checks for a prior claim and MongoDB enforces a unique index on the report ID and claimant ID.

22. **What are the available claim states?**

    A new claim is pending. The finder can accept or reject it. When an accepted claim is returned, it becomes completed.

23. **What happens when two claims are accepted at the same time?**

    Both operations update the same parent document inside transactions. MongoDB serializes conflicting writes through retries, and the second decision sees that a claim was already accepted.

24. **Why does local MongoDB run as a replica set?**

    Claim decisions, recovery, and moderation update multiple documents. The replica set supports transactions so those related database writes commit together.

25. **What happens when a found item is marked returned?**

    The server completes the accepted claim, marks the item as recovered, closes any outstanding claims, and records notifications.

26. **How are notifications delivered?**

    The API stores each event as a notification for its recipient. The frontend periodically retrieves the unread count and loads the full list on the Notifications page.

27. **How does the application protect contact details?**

    Public report queries return selected item fields. Account emails appear in the account response and authorized admin list. Claim evidence is accessible to the claimant, finder, and authorized administrator.

28. **What do HTTP 401, 403, and 409 mean here?**

    HTTP 401 indicates that a user must sign in again, 403 indicates insufficient permission, and 409 indicates a conflict such as a duplicate claim or an already recovered item.

29. **How did you test the core workflow?**

    The test suite exercised the Express API against MongoDB, including registration, authentication, uploads, filters, ownership rules, competing claims, notifications, and recovery. Running the frontend build and exercising the browser checked the client integration.

30. **What would you improve for real campus deployment?**

    Connect college SSO to verify enrolled students, add password recovery and moderation history, strengthen photo processing, and paginate the administrator views.
