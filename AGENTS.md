<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Agent skills

### Issue tracker

Local markdown files in `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context (`CONTEXT.md` + `docs/adr/` at root). See `docs/agents/domain.md`.

### Coding standards

RSC streaming (`use(promise)`), route co-location (`_components`, `_actions`, `_skeletons`), typed `Result<T, E>` error handling, React 19 hooks. See `docs/agents/coding-standards.md`.

# Project Rules

These rules are mandatory for all agents working in this project.

## General Principles

- Follow the existing project architecture, coding conventions, dependencies, and established patterns unless a change is necessary or explicitly requested.
- Do not introduce new architectural conventions, libraries, abstractions, or dependencies without a clear need or explicit user approval.
- Prefer simple, maintainable, type-safe solutions over unnecessary complexity.
- Make changes scoped to the task. Avoid unrelated refactoring or modifications.
- Inspect the relevant files and existing implementations before making changes.
- Do not assume a library API, framework capability, or project convention. Verify it against the installed version, existing code, or official documentation when necessary.
- Follow all applicable rules in this file when implementing, modifying, or reviewing code.

## Page and Layout Rules

### Server and Client Components

1. Default to Server Components

- Maximise the use of React Server Components wherever supported by the project's framework.
- Treat Server Components as the default. Use Client Components only when client-side capabilities are required.
- Do not turn an entire page, layout, or dashboard into a Client Component merely because one or more sections require interactivity, client-side state, or asynchronous data.
- Keep static markup, page composition, server-side data access, and non-interactive content in Server Components whenever possible.
- Keep the client boundary as small and localised as practical.
- Follow the framework's conventions for Server Components, Client Components, layouts, pages, and route handlers.

2. Render the Complete Static Layout on the Server

- Build the complete page structure in Server Components before introducing client-side behaviour.
- Keep static headings, section containers, descriptions, navigation elements, layout structure, and other non-interactive content server-rendered whenever possible.
- Render the page structure independently of the loading state of individual data-driven sections.
- Do not move static page markup into Client Components simply to simplify component composition.
- Server Components may compose Client Components as children or siblings. Preserve this separation when designing page layouts.

3. Initialise Independent Data Promises in Server Components

- Create separate promise variables in the appropriate Server Component for independently loadable data sections.
- Start data-fetching operations on the server and pass their promises to the components responsible for rendering the corresponding sections when supported by the framework.
- Use descriptive, domain-specific promise variable names, such as usersChartPromise, kpiMetricsPromise, and activityLogsPromise.
- Avoid combining independent data requests into one promise when doing so would unnecessarily block unrelated sections.
- Start independent requests early enough to allow them to run concurrently.
- Keep server-only data access, credentials, and secrets on the server. Never expose secrets or privileged data through Client Component props.
- Do not create promises in Client Components when the operation can appropriately be initiated in a Server Component.
- Do not pass promises across component boundaries unless the framework and React version support the pattern being used.

4. Isolate Data-Driven Sections

- Implement independently loaded or independently interactive sections as separate components when doing so improves loading behaviour, maintainability, or state isolation.
- Create Client Components only for sections that genuinely require client-side capabilities, such as:
  - Browser APIs, event handlers, or user interactions.
  - Client-side state and React hooks that require a client environment.
  - Resolving server-created promises through React's use hook, where supported.
  - Client-side updates or other framework-supported interactive behaviour.
- Keep each Client Component focused on its own responsibility.
- Do not combine unrelated dashboard sections or page regions into one large Client Component.
- Do not create unnecessary Client Components for purely static content.
- A data-driven section does not automatically need to be a Client Component. Prefer Server Components when they can fetch and render the data directly without requiring client-side behaviour.
- Use the smallest practical client boundary that satisfies the requirements.

5. Handle Promises and Loading States Correctly

- When using the server-created promise pattern, pass the promise from a Server Component to the appropriate Client Component and resolve it with React's use hook.
- Use Suspense boundaries and suitable fallbacks to manage pending promises.
- Give independently loading sections their own appropriate loading boundaries when independent rendering is desired.
- Create section-specific skeleton components for data-driven sections that need a loading placeholder.
- Place route-specific skeleton components in the route's \_skeletons directory.
- Ensure each skeleton reflects the shape and approximate dimensions of the content it replaces.
- Keep the rest of the page visible while an individual section is loading.
- Handle rejected promises through the appropriate error boundary or error-handling mechanism. Do not treat a loading skeleton as an error state.
- Do not introduce redundant loading state when Suspense or the framework already provides the required behaviour.
- Use the framework's route-level loading convention where appropriate, in addition to section-level Suspense boundaries when both serve distinct purposes.

6. Example: Independently Loading Admin Dashboard Sections
   The following example illustrates the intended architecture. Adapt component names, data access, and error handling to the project's framework and existing conventions.

```tsx title="page.tsx — Server Component"
import { Suspense } from "react";

import { getActivityLogs } from "@/services/activity";
import { getKpiMetrics } from "@/services/metrics";
import { getUsersChartData } from "@/services/users";

import { ActivityLogs } from "./_components/activity-logs";
import { KpiMetrics } from "./_components/kpi-metrics";
import { UsersChart } from "./_components/users-chart";

import { ActivityLogsSkeleton } from "./_skeletons/activity-logs-skeleton";
import { KpiMetricsSkeleton } from "./_skeletons/kpi-metrics-skeleton";
import { UsersChartSkeleton } from "./_skeletons/users-chart-skeleton";

export default function DashboardPage() {
  // Start independent requests on the server.
  const usersChartPromise = getUsersChartData();
  const kpiMetricsPromise = getKpiMetrics();
  const activityLogsPromise = getActivityLogs();

  return (
    <main>
      <header>
        <h1>Dashboard</h1>
        <p>Overview of platform activity and performance.</p>
      </header>

      <section aria-labelledby="metrics-heading">
        <h2 id="metrics-heading">Key metrics</h2>

        <Suspense fallback={<KpiMetricsSkeleton />}>
          <KpiMetrics metricsPromise={kpiMetricsPromise} />
        </Suspense>
      </section>

      <section aria-labelledby="users-heading">
        <h2 id="users-heading">User activity</h2>

        <Suspense fallback={<UsersChartSkeleton />}>
          <UsersChart chartDataPromise={usersChartPromise} />
        </Suspense>
      </section>

      <section aria-labelledby="activity-heading">
        <h2 id="activity-heading">Recent activity</h2>

        <Suspense fallback={<ActivityLogsSkeleton />}>
          <ActivityLogs logsPromise={activityLogsPromise} />
        </Suspense>
      </section>
    </main>
  );
}
```

```tsx title="_components/users-chart.tsx — Client Component"
"use client";

import { use } from "react";

import type { UsersChartData } from "@/types/users";
import { UsersChartView } from "./users-chart-view";

type UsersChartProps = {
  chartDataPromise: Promise<UsersChartData>;
};

export function UsersChart({ chartDataPromise }: UsersChartProps) {
  const chartData = use(chartDataPromise);

  return <UsersChartView data={chartData} />;
}
```

In this example, UsersChartView represents the chart's rendering implementation. It may be a Client Component if the charting library requires client-side capabilities. If the chart can be rendered entirely on the server, prefer a Server Component instead.

Important implementation requirements:

- The example assumes a React framework that supports Server Components, promise passing, and Suspense streaming. Adapt it to the actual framework and installed React version.
- Each data request begins independently. Do not await every request before returning the page when doing so would unnecessarily delay rendering the static layout.
- Each section has its own Suspense boundary, so a pending section does not have to delay unrelated sections.
- The section headings and page structure remain server-rendered.
- Only use the Client Component pattern for promise resolution when client-side behaviour or the intended rendering architecture justifies it. Server Components can also consume promises directly using await.
- Ensure promise result types, error handling, serialisation requirements, and loading behaviour match the actual data access implementation.

Core principle: Render the page structure on the server, initialise independent data promises on the server, and isolate client-side behaviour into small, focused components. Keep each independently loading section isolated without turning the entire page into a Client Component.

### Route Structure

- Follow the framework's required file and directory conventions.
- Maintain appropriate not-found and error-handling files for routes and layouts where supported by the framework.
- Place route-specific components in a \_components directory within the relevant route.
- Place route-specific server actions in a \_actions directory within the relevant route.
- Group related actions in the same file when they share a clear responsibility. Split them when doing so improves separation of concerns.
- Place route-specific loading skeleton components in a \_skeletons directory within the relevant route.
- Place reusable, cross-route components in the project's shared components directory.
- Place Zustand stores in the project's stores directory, with each store in its own file.
- Do not duplicate shared components, actions, or utilities across routes when an existing reusable implementation is appropriate.
- Do not force every component or utility into a prescribed directory when the framework or existing project conventions require another location.
- Keep components, actions, and utilities close to the features that own them.

### Search, Filtering, and Pagination

#### Server-Side Search

- Perform searches on the server by default, especially when searching database records, large datasets, or remote data sources.
- Do not fetch an entire dataset to filter it on the client when server-side searching is practical.
- Keep search inputs interactive on the client when necessary, but perform the actual search through an appropriate server-side mechanism, such as a Server Action, route handler, or server-side data-fetching function.
- Apply debouncing to search inputs to avoid triggering a server request for every keystroke. Use an appropriate delay for the interaction, typically around 300 milliseconds, unless the existing project convention or user experience requires otherwise.
- Cancel or disregard outdated requests when necessary so that stale search results do not overwrite newer results.
- Display appropriate loading, empty, and error states during searching.
- Preserve the existing server/client component separation. Do not turn an entire page into a Client Component merely to implement search.
- Validate and normalise search parameters on the server before using them in database queries or other data access operations.
- Use parameterised queries or the database library's safe query mechanisms. Never interpolate untrusted search input directly into SQL.
- Apply appropriate limits and pagination to search results rather than returning an unbounded dataset.

#### URL-Based Search and Filter State

- Store shareable search state in URL query parameters, including the search query and applicable filters.
- Keep the URL synchronised with the current search state so that users can refresh the page, share a link, and use browser navigation without unexpectedly losing their search.
- Use the framework's established routing and navigation APIs to read and update query parameters.
- Preserve unrelated query parameters when updating search or filter state.
- Reset pagination to the first page when a search query or filter changes, unless the feature explicitly requires different behaviour.
- Avoid creating duplicate sources of truth for URL state and local component state. Use local state for temporary input editing when necessary, and synchronise committed search state with the URL.
- Debounce the commitment of search input to the URL when appropriate, and avoid unnecessary navigation or history entries for every keystroke.
- Use browser history intentionally: prefer navigation behaviour that allows users to return to meaningful previous states without creating excessive history entries.
- Validate query parameters and apply safe defaults when values are missing, malformed, or outside permitted limits.

#### Pagination

- Implement pagination for pages that display large datasets or datasets that may grow substantially.
- Prefer server-side pagination when working with database records, remote data sources, or large result sets.
- Do not retrieve all records merely to paginate them in the client.
- Store the current pagination state in URL query parameters so that specific pages can be refreshed, bookmarked, and shared.
- Use a consistent query parameter convention, such as page and pageSize, following existing project conventions where available.
- Validate pagination parameters on the server. Enforce sensible limits on page numbers and page sizes, and never trust client-provided values without validation.
- Use the pagination strategy best suited to the dataset and query patterns. Offset-based pagination is suitable for many interfaces; cursor-based pagination may be preferable for large datasets or frequently changing records.
- Fetch only the records required for the requested page, together with the metadata needed to render pagination controls when available.
- Keep pagination controls accessible, clearly labelled, and consistent with the project's UI design.
- Provide appropriate loading, empty, and error states when changing pages.
- Reset the current page when a search query or filter changes, unless explicitly required otherwise.
- Handle out-of-range pages gracefully, such as by redirecting to a valid page or displaying an appropriate empty state.
- Ensure pagination and search work together, preserving the active search query and filters when the user changes pages.

#### Search and Pagination Together

- Treat the URL query parameters as the source of truth for committed search, filter, and pagination state.
- Apply search and filters on the server before calculating pagination totals and retrieving the requested page.
- Ensure the total count and displayed records correspond to the same search and filter criteria.
- Debounce search input, update the relevant query parameters, and fetch the corresponding results through the framework's supported navigation or data-fetching mechanism.
- Reset pagination when the committed search query or applicable filters change.
- Preserve the current query and filters when navigating between pages.
- Prevent stale responses and unnecessary requests when users type quickly or navigate between pages.
- Keep static page structure and layout in Server Components wherever possible, and isolate client-side search inputs and pagination interactions into small Client Components when needed.
- Do not add pagination to small, bounded datasets when doing so would add unnecessary complexity. Use pagination when dataset size, performance, or usability warrants it.

## Error Handling

- Use the project's established Result type for operations that can fail when it is available and appropriate.
- Represent expected failures explicitly using typed success and error results.
- Define meaningful error types that distinguish relevant failure cases.
- Return clear, actionable error information without exposing secrets, credentials, stack traces, or sensitive implementation details to end users.
- Handle dangerous operations explicitly, including database mutations, external service calls, filesystem operations, and other operations that may fail or have side effects.
- Do not silently swallow errors.
- Do not use broad catch blocks as a substitute for understanding the expected failure modes.
- Preserve useful error context when propagating or translating errors.
- Validate untrusted inputs at appropriate boundaries, including server actions, route handlers, and external API integrations.
- Use appropriate error boundaries for rendering failures and appropriate loading boundaries for pending asynchronous operations.
- Do not return a successful result when the underlying operation has failed.
- Follow the existing Result library's actual API rather than assuming helper names or return conventions.

Example, assuming a Result implementation with ok and err helpers:

```ts
import { err, ok, type Result } from "your-result-library";

export type Users = User[];

export async function getAllUsers(): Promise<Result<Users, CustomError>> {
  try {
    const users = await fetchUsers();

    return ok(users);
  } catch (cause: unknown) {
    return err(toCustomError(cause));
  }
}
```

Adapt the example to the Result library and error types already used in the project. Do not introduce a new Result library solely to match this example.

## React Rules

- Follow the React APIs and patterns supported by the installed React version.
- Use hooks only in the component or custom-hook environments permitted by React.
- Use useTransition for suitable non-urgent updates and asynchronous transitions when supported by the installed version.
- Use useLayoutEffect only when work must happen synchronously in relation to browser layout, such as measuring or positioning elements before paint. Prefer useEffect for ordinary side effects.
- Use useOptimistic for appropriate optimistic UI updates when supported by the installed version.
- Use React's use hook for supported promise or context consumption patterns.
- Use the React <Activity> component only when the installed React version supports it and its lifecycle and visibility behaviour fit the use case.
- Do not use hooks or components simply because they are listed in this document. Select them based on the requirements of the feature.
- Follow React's rules for hook ordering, effects, state updates, and component rendering.
- Clean up subscriptions, event listeners, and other resources when necessary.
- Avoid effects for derived values that can be calculated directly during rendering.
- Avoid unnecessary state, effects, memoisation, and abstractions.

## Client State Management

- Use local React state for state that belongs to a single component or a small, closely related component subtree.
- Use Zustand for complex client-side UI state that needs to be shared across components or maintained in a central store.
- Do not introduce a global store for state that can reasonably remain local.
- Create Zustand stores in the project's stores directory.
- Maintain each store in a separate file.
- Keep stores focused on a clear domain or responsibility.
- Avoid duplicating server data in client-side stores unless there is a concrete requirement.
- Do not use client-side state management to replace appropriate server-side data fetching or server-side data ownership.
- Follow the existing project's conventions for cache invalidation, optimistic updates, and synchronisation with server data.

## UI and Design Rules

### Layout and Visual Design

- Use bento-grid layouts when appropriate for the content and information hierarchy. Do not force a bento grid onto interfaces where another layout is clearer or more usable.
- Never use gradients. Use solid colours, the established design tokens, borders, and other theme-consistent treatments instead.
- Use the project's branding colours and design tokens consistently.
- Prefer distinctive, readable fonts such as Roboto or Manrope when they fit the project's design. Reuse the existing font configuration whenever one is already established.
- Do not introduce additional fonts without a clear design requirement.
- Use sentence case for paragraphs, descriptions, labels, buttons, and other ordinary interface text. Use title case for headings and section titles.
- Maintain consistent spacing, typography, sizing, alignment, and visual hierarchy.
- Avoid unnecessary decorative elements, including dots, status indicators, badges, icons, and ornamental markers. Add them only when they convey useful information or improve usability.
- Prefer simple, purposeful interfaces over visual clutter.
- Use the concentric corner-radius formula for nested shapes: when an inner shape sits inside an outer shape with a gap smaller than 32px, calculate the inner corner radius as the outer corner radius minus the gap.

```
inner radius = outer radius - gap
```

Apply this formula where the nested shapes have corresponding rounded corners. Keep the resulting radius non-negative and consistent with the design system.

### Theme and Branding

- If the project defines a theme, follow that theme consistently across the interface.
- Use existing theme tokens for colours, backgrounds, borders, typography, radii, and other supported design properties.
- Do not introduce unrelated colours, visual styles, or design systems.
- Use values outside the established theme tokens only when a specific visual requirement cannot reasonably be met with existing tokens. Keep such exceptions minimal and consistent with the brand.
- Never use gradients, including gradients introduced by new components or third-party UI primitives.
- Preserve the existing theme's light-mode, dark-mode, and other supported variants.
- Do not hardcode theme-dependent colours when an existing semantic token is available.
- Ensure branding colours maintain sufficient contrast in every supported theme.

### Components and UI Libraries

-- Prefer reusing and composing existing components over creating near-duplicates.

- Do not introduce additional dependencies or UI primitives without a clear requirement.
- Use icons sparingly. Add them only when they improve clarity, recognition, or usability.
- Do not add decorative dot indicators, notification dots, status dots, or similar markers unless they communicate meaningful information.
- Ensure components provide appropriate loading, empty, success, error, and disabled states where applicable.

### Content and Typography

- Use simple, concise, user-friendly language.
- Use sentence case for body text, descriptions, labels, buttons, and other ordinary interface copy.
- Use title case for headings and section titles.
- Make headings descriptive and maintain a clear content hierarchy.
- Include enough textual context for users to understand the purpose of a page, section, control, or action.
- Make the first-time user experience understandable without requiring prior knowledge of the application.
- Avoid unnecessary technical terminology and AI-related jargon in user-facing interfaces.
- Never introduce new AI jargon unless explicitly required by the feature.
- Prefer clear action labels over vague labels.
- Explain important consequences before destructive or irreversible actions.
- Provide useful feedback for successful actions and actionable messages when operations fail.
- Do not use placeholder text as a substitute for necessary instructions or accessible labels.

### Semantic HTML and Accessibility

- Use semantic HTML elements according to their intended meaning. Prefer elements such as main, header, nav, section, article, aside, and footer where appropriate.
- Use native HTML controls before introducing custom interactive elements.
- Follow WCAG accessibility requirements, targeting WCAG 2.2 Level AA unless the project specifies a stricter standard.
- Ensure sufficient colour contrast for text, controls, boundaries, and meaningful visual indicators.
- Do not communicate status, errors, selection, or meaning through colour alone.
- Provide accessible names and labels for interactive controls.
- Use appropriate heading levels and maintain a logical document structure.
- Ensure all functionality is available through a keyboard, with visible focus indicators and logical focus order.
- Support screen readers with appropriate accessible names, descriptions, roles, and state attributes.
- Associate form fields with labels and provide accessible validation errors and instructions.
- Provide meaningful alternative text for informative images. Use empty alternative text for purely decorative images.
- Respect reduced-motion preferences and provide appropriate alternatives to non-essential animations.
- Do not introduce motion that causes avoidable discomfort, distraction, or accessibility problems.
- Test accessibility using appropriate automated tools and manual checks where practical. Automated checks alone do not establish full WCAG compliance.

### Animation and Scroll Behaviour

- Respect the prefers-reduced-motion media query for users who prefer reduced motion.
- Disable, remove, or simplify non-essential transitions, animations, parallax effects, and other motion when reduced motion is requested.
- Do not make essential information or functionality dependent on animation.
- Use IntersectionObserver for viewport-entry detection, lazy activation, and visibility-based behaviour when needed.
- Do not use document.addEventListener("scroll", ...) for visibility detection or other tasks that are better handled by IntersectionObserver.
- Use scroll event listeners only when actual scroll-position tracking is necessary and IntersectionObserver is insufficient. Clean up event listeners and avoid unnecessary work during scrolling.
- Do not introduce animations, observers, or scroll handlers without a concrete requirement.

### Loading States and Skeleton Components

- Provide loading feedback for asynchronous content when it improves the user's understanding of the interface.
- Prefer keeping a section's skeleton component in the same file as its associated Client Component when the skeleton is specific to that component.
- Use a clearly named skeleton component, such as UsersChartSkeleton, in the same file as UsersChart when the skeleton exists only to represent that component's loading state.
- Reuse the same skeleton component in the Client Component's loading state and in its surrounding Suspense fallback where practical.
- Use the route's \_skeletons directory only when a skeleton is intentionally maintained as a separate component rather than alongside its associated Client Component. Examples include a genuinely independent skeleton, a skeleton shared across multiple components, or a skeleton that does not belong to a particular Client Component.
- Do not create separate skeleton files and directories for every Client Component when keeping the skeleton alongside the component is simpler.
- Keep skeletons visually consistent with the content they represent, including approximate dimensions, spacing, and layout.
- Avoid skeleton animations when reduced motion is requested.
- Keep loading states separate from empty and error states. A completed request with no data must not display an endless skeleton.
- Preserve the surrounding server-rendered layout while individual sections load independently, using appropriate Suspense boundaries.

### Responsive Design

- Design interfaces to work across supported mobile, tablet, and desktop viewport sizes.
- Use the project's existing responsive breakpoints and layout conventions.
- Ensure bento grids and other multi-column layouts adapt to narrower screens without causing horizontal overflow.
- Preserve content hierarchy and usability when layouts collapse or rearrange.
- Avoid fixed dimensions when they prevent content from adapting to different screen sizes or text lengths.
- Ensure interactive controls remain usable on touch devices and at supported zoom levels.

### Website SEO

These rules apply to public-facing websites and landing pages, not automatically to authenticated web applications or private dashboards.

- Treat SEO as a required part of implementing or modifying a public-facing website.
- Use meaningful, descriptive page titles and meta descriptions.
- Use semantic HTML and a logical heading hierarchy.
- Provide descriptive URLs and meaningful internal links where appropriate.
- Use appropriate metadata, canonical URLs, and indexing directives according to the site's routing and publishing requirements.
- Use structured data only when it accurately represents the page content and is appropriate for the page type.
- Provide meaningful alternative text for informative images.
- Optimise images and other assets to support loading performance.
- Consider mobile usability, page performance, and Core Web Vitals.
- Ensure important content is available to search engines through the framework's supported rendering strategy.
- Avoid duplicate titles, duplicate metadata, thin content, keyword stuffing, and misleading structured data.
- Write useful, original content that addresses the intended audience's needs and search intent.
- Use the framework's established metadata APIs rather than manually duplicating metadata mechanisms.
- Do not apply public-search indexing requirements to private dashboards, authenticated pages, or sensitive application routes. Use appropriate indexing restrictions where required.

### Final UI Review

Before completing a UI task, verify that:

- The interface follows the established theme and branding.
- No gradients or unnecessary decorative indicators have been introduced.
- Typography, casing, spacing, and nested corner radii are consistent.
- Semantic HTML and keyboard accessibility have been considered.
- Reduced-motion preferences are respected.
- Loading skeletons are colocated with their Client Components unless a separate skeleton component is justified.
- Responsive layouts work across the relevant viewport sizes.
- Public-facing website pages include appropriate SEO metadata and content.
- Loading, empty, error, and success states are handled where applicable.

## Runtime and Tooling

- Use the Bun runtime and the project's configured Bun tooling for supported development tasks.
- Follow the existing dependency-management, formatting, linting, type-checking, and task-running conventions.
- Do not introduce a different runtime or package manager without explicit approval.
- Inspect Bun.json, import maps, task definitions, and relevant configuration before running development commands.
- Use compatible package versions and the APIs supported by the project's installed dependencies.
- Do not assume that every Node.js API, package script, or package-manager command is available in the Bun environment.

## Database Rules

These rules apply only when the project contains a database backend.

### Schema and Data Modelling

- Obtain explicit user approval before creating or modifying database tables or proposing a table design as the implementation to proceed with.
- Before requesting approval, explain the proposed schema, its purpose, relevant columns, relationships, and important constraints.
- Do not proceed with an unapproved table design.
- Preserve existing schema conventions unless a change is necessary and approved.
- Maintain appropriate database normalisation while considering real query patterns and justified Bunrmalisation requirements.
- Design schemas so that future changes do not unnecessarily affect unrelated features.
- Avoid duplicating data when a reliable relationship or existing source of truth is appropriate.

### Constraints and Integrity

- Add appropriate indexes for actual query patterns.
- Use unique indexes or constraints where uniqueness is required.
- Define foreign keys and referential actions where appropriate.
- Use NOT NULL, CHECK, default values, and other constraints when they express meaningful data-integrity requirements.
- Do not add redundant indexes or constraints without a clear purpose.
- Consider the performance and integrity implications of schema changes.

### Queries and Transactions

- Use transactions for operations that require multiple database changes to succeed or fail together.
- Keep transactions appropriately scoped and avoid holding them open during unnecessary external operations.
- Use parameterised queries or the database library's safe query mechanisms.
- Apply appropriate authorisation and validation before data mutations.
- Consider pagination, query performance, concurrency, and race conditions where relevant.
- Use migrations and the project's established schema-change workflow.
- Never perform destructive database changes without the required approval and safeguards.

## Testing Rules

- Place tests in a **tests** directory alongside the code or feature being tested, following the established project conventions.
- Place route-related tests in the relevant route's **tests** directory.
- Apply the same organisation to nested routes.
- Use the project's existing test framework and Bun-compatible tooling.
- Add or update tests when introducing or changing functionality.
- Cover relevant success paths, failure paths, boundary conditions, and important edge cases.
- Test validation, authorisation, and error handling where applicable.
- Test asynchronous loading and independent section behaviour when these are important to the feature.
- Test observable behaviour rather than implementation details wherever practical.
- Keep tests deterministic and avoid unnecessary dependencies on external services.
- Mock external dependencies when appropriate and when doing so does not undermine the behaviour being tested.
- Do not modify or remove existing tests merely to make a change pass without understanding and addressing the underlying issue.

## Documentation Rules

- Update README.md when a new feature changes the information developers or users need to understand, install, configure, or use the application.
- If README.md does not exist and the feature requires project-level documentation, create it.
- Update relevant existing documentation when behaviour, configuration, APIs, database schemas, or development workflows change.
- Keep documentation concise, clear, and developer-friendly.
- Use straightforward language and avoid unnecessary AI-related jargon.
- Add documentation comments to exported modules, public classes, and public functions when they clarify purpose, usage, constraints, or non-obvious behaviour.
- Do not add redundant comments that merely repeat what the code already expresses.
- Document non-obvious architectural decisions, important invariants, and necessary setup instructions.
- Ensure documentation reflects the actual implementation. Do not document features or behaviour that do not exist.

## Security and Data Protection

- Never expose secrets, credentials, private keys, or server-only environment variables in client-side code.
- Validate and authorise untrusted input at the appropriate server boundary.
- Enforce access control on the server. Do not rely on hidden UI elements or client-side checks as security controls.
- Avoid logging sensitive information.
- Use the project's established authentication, authorisation, and session-management mechanisms.
- Follow the principle of least privilege when accessing databases, external services, and other protected resources.
- Avoid unsafe handling of user-provided content, SQL, URLs, filesystem paths, and other untrusted data.
- Apply the project's established security conventions instead of introducing an unrelated security architecture.

## Change Management

- Inspect the relevant implementation and configuration before modifying code.
- Prefer targeted changes that solve the requested problem without unrelated refactoring.
- Preserve existing behaviour unless a change is required by the task.
- Do not overwrite user changes or discard unrelated modifications.
- Do not add dependencies, files, abstractions, or architectural conventions without a clear reason.
- If requirements conflict with these rules, follow explicit user instructions where appropriate and clarify material ambiguities before making consequential decisions.
- If an existing convention conflicts with a rule in this document, identify the conflict and choose the least disruptive approach that satisfies the project's requirements.

## Build and Verification Rules

- Never run a build command.
- Do not execute commands that trigger a production build indirectly.
- Run appropriate non-build verification commands when available and relevant, such as targeted tests, linting, formatting checks, or type checking, provided they do not trigger a build.
- Do not claim that the project builds successfully unless an authorised build has actually been run.
- When reporting completion, explicitly tell the user to run the build for verification.
- If the user subsequently reports build errors, help investigate and resolve them without running the build yourself.
- Clearly distinguish between checks that were run, checks that were not run, and issues that remain unresolved.

## Completion Summary

When a task is complete, provide a concise summary that includes:

- What was changed or implemented.
- Important architectural or behavioural decisions.
- Tests and other verification commands that were run, with their outcomes.
- Any known limitations or outstanding issues.
- A reminder that the user must run the build for final verification.
