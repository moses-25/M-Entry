# M-Entry

# Sprint 6 Retrospective

**Sprint:** Sprint 06  
**Workstream:** ME-S6-01 – Initial User and Organization Database Models  
**Repository:** [moses-25/M-Entry](https://github.com/moses-25/M-Entry)  
**Sprint Parent Issue:** [#196](https://github.com/moses-25/M-Entry/issues/196)  
**Review Period:** December 20–25, 2026

---

## 1. Purpose of the Retrospective

The purpose of this retrospective is to evaluate how Sprint 6 was planned, executed, reviewed, and documented.

Unlike the Sprint Review, which focuses on the delivered product and completed functionality, this retrospective examines the development process, collaboration, technical decisions, workflow efficiency, and opportunities for improvement.

The retrospective focuses on the implementation of the initial User and Organization database models.

## 2. What Went Well?

### 2.1 Clear decomposition of the sprint

The parent issue was divided into six smaller, sequential sub-issues covering:

- Requirements analysis and database schema design.
- User and system-level role models.
- Organization and organization membership models.
- Database migrations.
- Database integration tests.
- Technical documentation.

This decomposition provided a logical implementation sequence and made the work easier to track.

### 2.2 Strong separation of database responsibilities

The implementation maintained a clear distinction between system-level roles and organization memberships.

This was an important architectural decision because a user may hold multiple global roles while also belonging to multiple organizations.

Keeping these responsibilities separate creates a more maintainable foundation for future authorization and organization-management functionality.

### 2.3 Incremental implementation

The work progressed from requirements and schema design into models, migrations, tests, and documentation.

This reduced the likelihood of treating database implementation as a single large task and encouraged each layer to build upon the preceding work.

### 2.4 Database integrity was considered early

The implementation included database-level constraints, foreign keys, indexes, uniqueness rules, and status validation.

This is a positive outcome because data integrity was considered part of the database design rather than postponed until application-level functionality was introduced.

### 2.5 Documentation accompanied implementation

The architecture documentation was updated to describe the new models and their relationships.

This provides a useful reference for developers who will build authentication, authorization, and organization-related functionality on top of the database foundation.

---

## 3. What Did Not Go Well?

### 3.1 Incomplete pull-request traceability

Not every implementation issue has a corresponding linked pull request established by the retrospective inspection.

Although the relevant implementation commits are present in the main branch, the missing links make it harder to reconstruct the complete review and integration history.

**Impact:** Reduced visibility into which changes were reviewed, how they were integrated, and which implementation evidence belongs to each issue.

### 3.2 Acceptance criteria were not reconciled

The parent issue and its child issues were closed while their acceptance criteria and Definition of Done checklists remained unchecked.

This created a difference between the formal GitHub status and the visible completion records.

**Impact:** Someone reviewing the project later cannot immediately determine which acceptance criteria were verified before closure.

### 3.3 Verification evidence was not sufficiently visible

Automated integration tests and CI configuration were implemented, but the retrospective inspection did not establish a fresh successful CI execution.

**Impact:** The project has test infrastructure, but the evidence of successful execution is not immediately available in the reviewed records.

### 3.4 Issue closure sequencing was inconsistent

Some issues were closed before their associated pull requests were merged.

This indicates that issue closure was not consistently treated as the final step after implementation, review, integration, and verification.

**Impact:** The project history requires additional investigation to understand the actual completion sequence.

---

## 4. What Did We Learn?

### 4.1 Closing an issue is not the same as proving completion

An issue should be closed because its acceptance criteria have been satisfied, not simply because implementation work has stopped.

The team should maintain a clear relationship between the issue's status and the evidence supporting its completion.

### 4.2 Architectural decisions should be established before implementation

The separation between global roles and organization memberships demonstrates the value of resolving important data-modeling decisions before writing ORM models.

Doing so helps prevent inconsistent relationships and expensive structural changes later.

### 4.3 Database constraints are part of the domain design

Application validation alone is not enough to guarantee data integrity.

Important business rules, such as preventing duplicate memberships or duplicate role assignments, should be enforced at the database level where appropriate.

### 4.4 Testing should be part of the implementation workflow

Tests should not simply be added at the end of a sprint.

They should be developed alongside the database models and migrations, with successful execution recorded as part of the completion evidence.

### 4.5 Documentation must describe actual implementation

Technical documentation should distinguish between functionality that exists and functionality that is planned.

This is particularly important for authentication, authorization, and organization-management capabilities that depend on the database foundation but were not delivered by this workstream.

---

## 5. Improvement Actions for Future Sprints

The following actions are recommended for future development cycles.

| Area                   | Improvement action                                                   | Expected outcome                |
| ---------------------- | -------------------------------------------------------------------- | ------------------------------- |
| Issue planning         | Define measurable acceptance criteria before implementation          | Clear completion expectations   |
| Branch and PR workflow | Maintain one traceable implementation path per issue where practical | Better review history           |
| Code review            | Complete review and merge before closing implementation issues       | Consistent issue lifecycle      |
| Testing                | Record successful local or CI test execution                         | Verifiable quality evidence     |
| Database changes       | Verify migration upgrade and downgrade behavior where practical      | Safer schema evolution          |
| Documentation          | Update technical documentation alongside implementation              | More accurate project knowledge |
| Issue closure          | Reconcile every acceptance criterion and Definition of Done item     | Reliable project tracking       |

---

## 6. Proposed Definition of Done for Future Database Issues

Future database-related issues should only be considered complete when the applicable requirements below are satisfied:

- [ ] Implementation follows the approved architecture and requirements.
- [ ] Database constraints and relationships are reviewed.
- [ ] Required migrations are generated and reviewed.
- [ ] Relevant automated tests are implemented.
- [ ] Tests have been executed successfully.
- [ ] CI results are checked where applicable.
- [ ] Documentation reflects the actual implementation.
- [ ] Changes have been reviewed and integrated into the target branch.
- [ ] The implementation pull request is linked to its GitHub issue.
- [ ] Acceptance criteria and Definition of Done checklists are reconciled.
- [ ] The issue is closed only after its completion evidence is available.

---

## 7. Follow-up Commitments

The following commitments should guide the next development cycles:

1. Improve traceability between GitHub issues, implementation branches, commits, and pull requests.
2. Make test execution results visible before marking work complete.
3. Treat acceptance criteria as a completion checklist rather than descriptive documentation only.
4. Keep database architecture decisions documented and consistent with the actual implementation.
5. Preserve the separation between system-level permissions and organization-level responsibilities.
6. Review issue status and completion evidence before closing sprint work.

These commitments are process improvements, not claims that all outstanding Sprint 6 tracking issues have already been corrected.

---

## 8. Overall Retrospective Assessment

Sprint 6 established a meaningful database foundation for M-Entry.

The development process benefited from structured issue decomposition, deliberate schema design, incremental implementation, and attention to database integrity.

However, the sprint also exposed weaknesses in completion tracking, pull-request traceability, and the visibility of verification evidence.

The most important improvement is to strengthen the relationship between implementation, testing, code review, documentation, and issue closure.

Future sprints should preserve the technical discipline demonstrated during database design while making completion evidence more consistent and transparent.

## 9. Final Reflection

Sprint 6 demonstrated that successful software development requires more than implementing the requested functionality.

A maintainable engineering process must also ensure that decisions are documented, changes are reviewed, tests are executed, and completion can be independently understood from the project's records.

The key lesson from this sprint is:

**Build carefully, verify explicitly, document accurately, and close issues with evidence.**

This principle should guide the execution of future M-Entry development cycles.

---

**Retrospective scope:** This document covers the ME-S6-01 database foundation workstream under parent issue #196 and sub-issues #197–#202. It does not evaluate the separate workstream tracked by issue #242.
