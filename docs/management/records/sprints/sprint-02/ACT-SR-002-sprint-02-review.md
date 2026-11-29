# Sprint Review Meeting Minutes – Sprint 02

**Document Code:** ACT-SR-002  
**Project:** M-Entry (Mobile Entry)  
**Sprint:** Sprint 02  
**Review Date:** 2026-11-27
**Sprint Start Date:** 2026-11-23  
**Sprint End Date:** 2026-11-27  
**Scrum Master:** Moses Otieno Ochieng  
**Product Owner:** Not documented  
**Repository:** https://github.com/moses-25/M-Entry  
**GitHub Project:** https://github.com/users/moses-25/projects/2

---

## 1. Participants

Record of participants who attended the Sprint Review was not available in the repository at the time of preparing this document.

| Name                          | Role                            | Attendance |
| ----------------------------- | ------------------------------- | ---------- |
| Cristian Camilo (Cristianco9) | Project Reviewer / Instructor   | Remote     |
| Moses Otieno (moses-25)       | Scrum Master and Sole Developer | Remote     |

**Additional Stakeholders:**

No additional stakeholders, advisors, or invited participants were identified in the available Sprint 2 records.

## 2. Sprint Goal Evaluation

**Original Sprint Goal:**

A formally documented Sprint 2 goal was not available in the Sprint Planning record.

Based on the Sprint 2 GitHub milestone and its associated backlog items, the operational focus was to complete outstanding Sprint 1 documentation tasks and advance the structural and architectural design documentation of the M-Entry system. This included completing the component diagram, class diagrams, and database diagrams.

**General Outcome:**

Sprint 2 recorded 14 issues under the `Sprint2` milestone. All 14 issues were closed by the end of the sprint period, with no open issues remaining in the milestone.

The repository contains supporting technical documentation and visual design deliverables, including:

- A component and infrastructure architecture diagram.
- Four UML class diagram images.
- Supporting class diagram documentation.
- Nine database-related diagram images.
- Updated project and technical documentation.

The available evidence indicates that the sprint's documentation and system-design activities progressed substantially.

However, formal Product Owner acceptance and confirmation that every acceptance criterion satisfied the Definition of Done were not recorded. Therefore, GitHub closure is reported separately from formal acceptance of the completed increments.

**Sprint Performance Summary:**

| Metric                                |       Result |
| ------------------------------------- | -----------: |
| Planned Story Points                  | Not recorded |
| Completed Story Points                | Not recorded |
| Incomplete Story Points               | Not recorded |
| Number of Planned Backlog Items       |           14 |
| Number of GitHub-Closed Backlog Items |           14 |
| Number of Open Backlog Items          |            0 |

**Sprint Goal Achievement:**

The available repository evidence indicates that the main documentation activities represented in the Sprint 2 milestone were completed and recorded as closed.

The resulting design documentation provides a clearer structural foundation for the M-Entry system. The class diagrams describe the system's core domain, ticketing and payment responsibilities, scanner and synchronization structures, and application services. The database diagrams provide a visual representation of important data-management areas, including users, events, tickets, payments, verification, synchronization, and reporting.

These deliverables support the project's transition from requirements and design documentation towards implementation.

Formal Sprint Goal acceptance remains unverified because the original Sprint Planning goal and Product Owner's final assessment were not recorded.

## 3. Sprint Backlog Review

The following table represents the 14 issues assigned to the `Sprint2` GitHub milestone.

| ID                                                     | Backlog Item                                        | Status        |       Planned SP |     Completed SP |
| ------------------------------------------------------ | --------------------------------------------------- | ------------- | ---------------: | ---------------: |
| [#130](https://github.com/moses-25/M-Entry/issues/130) | Complete issues pending from Sprint 01              | Closed        |    Not estimated |     Not recorded |
| [#131](https://github.com/moses-25/M-Entry/issues/131) | Classes Diagram                                     | Closed        |    Not estimated |     Not recorded |
| [#132](https://github.com/moses-25/M-Entry/issues/132) | Database Diagrams                                   | Closed        |    Not estimated |     Not recorded |
| [#133](https://github.com/moses-25/M-Entry/issues/133) | Complete issues pending from Sprint 01              | Closed        |    Not estimated |     Not recorded |
| [#134](https://github.com/moses-25/M-Entry/issues/134) | Classes Diagram follow-up                           | Closed        |    Not estimated |     Not recorded |
| [#135](https://github.com/moses-25/M-Entry/issues/135) | Classes Diagram follow-up                           | Closed        |    Not estimated |     Not recorded |
| [#136](https://github.com/moses-25/M-Entry/issues/136) | Database Diagrams follow-up                         | Closed        |    Not estimated |     Not recorded |
| [#137](https://github.com/moses-25/M-Entry/issues/137) | Component Diagram follow-up                         | Closed        |    Not estimated |     Not recorded |
| [#138](https://github.com/moses-25/M-Entry/issues/138) | Class Diagram Requirements and Design Preparation   | Closed        |    Not estimated |     Not recorded |
| [#139](https://github.com/moses-25/M-Entry/issues/139) | CD-01: Core Domain Class Diagram                    | Closed        |    Not estimated |     Not recorded |
| [#140](https://github.com/moses-25/M-Entry/issues/140) | CD-02: Ticketing and Payment Class Diagram          | Closed        |    Not estimated |     Not recorded |
| [#141](https://github.com/moses-25/M-Entry/issues/141) | CD-03: Scanner and Synchronization Class Diagram    | Closed        |    Not estimated |     Not recorded |
| [#142](https://github.com/moses-25/M-Entry/issues/142) | CD-04: Application Services Class Diagram           | Closed        |    Not estimated |     Not recorded |
| [#143](https://github.com/moses-25/M-Entry/issues/143) | Class Diagram Review and Documentation Finalization | Closed        |    Not estimated |     Not recorded |
|                                                        | **Total**                                           | **14 Closed** | **Not recorded** | **Not recorded** |

**Status Definitions:**

- **Closed:** GitHub records the issue as closed. This indicates administrative completion in the repository but does not independently establish Product Owner acceptance.
- **Open:** The issue remains active in GitHub.
- **In Progress:** Work has started but the issue remains open.
- **Not Started:** No implementation or documentation activity has been recorded.
- **Blocked:** Work cannot continue because of an identified impediment or dependency.

**Important Considerations:**

- All 14 issues assigned to the Sprint 2 milestone were closed.
- No Story Point estimates were identified in the milestone records.
- Issues #130 and #133 have similar descriptions, as do several of the follow-up issues. They are reported separately because they are separate GitHub records.
- The database sub-issues #144–#153 were also closed, but they were not assigned to the `Sprint2` milestone and are therefore not included in the 14-item milestone count.
- Formal Product Owner acceptance must be confirmed separately.

## 4. Product Increment Demonstration

The repository contains technical design and documentation deliverables associated with the sprint's work.

| ID      | Increment / Functionality                 | Description                                                                                                                                                                    | Evidence                                                                                                                                      |
| ------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| INC-001 | Component and Infrastructure Architecture | Visual representation of the system's major components and infrastructure relationships.                                                                                       | [Component Diagram](https://github.com/moses-25/M-Entry/tree/main/docs/resources/Component-diagram)                                           |
| INC-002 | Core Domain Class Diagram                 | Structural representation of users, organizations, memberships, events, event staff, and ticket tiers.                                                                         | [CD-01](https://github.com/moses-25/M-Entry/blob/main/docs/resources/Classes-Diagram/CD-01%20%E2%80%93%20CORE%20DOMAIN%20CLASS%20DIAGRAM.jpg) |
| INC-003 | Ticketing and Payment Class Diagram       | Representation of orders, payments, payment gateways, tickets, and refunds.                                                                                                    | [CD-02](https://github.com/moses-25/M-Entry/blob/main/docs/resources/Classes-Diagram/CD-02-Ticketing-and-Payment.jpg)                         |
| INC-004 | Scanner and Synchronization Class Diagram | Representation of scanner devices, ticket verification, local scan storage, and synchronization.                                                                               | [CD-03](https://github.com/moses-25/M-Entry/blob/main/docs/resources/Classes-Diagram/CD-03-Scanner-and-Synchronization.jpg)                   |
| INC-005 | Application Services Class Diagram        | Representation of application services and their responsibilities within the system.                                                                                           | [CD-04](https://github.com/moses-25/M-Entry/blob/main/docs/resources/Classes-Diagram/CD-04-Application-Services.jpg)                          |
| INC-006 | Database Design Documentation             | Database diagrams covering user access, organization and event management, ticket management, payments, verification, synchronization, reporting, constraints, and validation. | [Database Diagrams](https://github.com/moses-25/M-Entry/tree/main/docs/resources/Database-diagram)                                            |
| INC-007 | Class Diagram Documentation               | Supporting documentation for the four class diagrams.                                                                                                                          | [Class Diagram Documentation](https://github.com/moses-25/M-Entry/blob/main/docs/resources/Classes-Diagram/M-Entry-Class-Diagrams%20final.md) |

**Demonstration Environment:**

- Application URL: Not available in the reviewed repository evidence.
- API Documentation: Not available as a deployed API documentation URL.
- Repository: https://github.com/moses-25/M-Entry
- Deployment Environment: No deployment evidence identified.
- Demonstration Date: 2026-11-27
- Meeting Format: Remote.

**Demonstration Notes:**

The available increments are primarily system-design and technical-documentation deliverables rather than a deployed, operational application.

The component diagram provides an architectural overview of the system. The four class diagrams describe the responsibilities and relationships of the principal system classes, including the ticketing, payment, scanning, and application-service areas.

The database diagrams provide a visual foundation for the planned PostgreSQL data model and its supporting modules.

The repository does not contain a Sprint Review recording or meeting notes confirming that these deliverables were demonstrated to the Product Owner or other stakeholders during a formal meeting.

**Technical Evidence:**

- [Component and Infrastructure Architecture](https://github.com/moses-25/M-Entry/tree/main/docs/resources/Component-diagram)
- [Class Diagram Resources](https://github.com/moses-25/M-Entry/tree/main/docs/resources/Classes-Diagram)
- [Database Diagram Resources](https://github.com/moses-25/M-Entry/tree/main/docs/resources/Database-diagram)
- [Project Documentation](https://github.com/moses-25/M-Entry/tree/main/docs/resources/Project-document)
- [Commit History](https://github.com/moses-25/M-Entry/commits/main)
- No pull requests were returned by the repository's pull request listing.

## 5. Acceptance Criteria Validation

The Sprint 2 issues were closed in GitHub, and supporting deliverable files are present in the repository. However, the repository does not provide a recorded Product Owner acceptance decision for each backlog item.

| Backlog Item                      | Acceptance Criteria                                                                     | Result                                           | Observations                                                                                                           |
| --------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| #131 – Classes Diagram            | Four class diagrams, appropriate class relationships, and supporting documentation.     | Evidence available; formal acceptance unrecorded | Four class diagram images and supporting Markdown documentation are present.                                           |
| #132 – Database Diagrams          | Database entities, relationships, schema, module diagrams, constraints, and validation. | Evidence available; formal acceptance unrecorded | Nine database-related diagram images are present. Separate ERD and relational schema deliverables should be confirmed. |
| #137 – Component Diagram          | Component architecture documentation.                                                   | Evidence available; formal acceptance unrecorded | Component image and editable Draw.io file are present.                                                                 |
| #138 – Class Diagram Preparation  | Validated class inventory and structural design preparation.                            | GitHub issue closed                              | The issue is closed; independent approval evidence was not identified.                                                 |
| #139 – CD-01                      | Core domain classes and relationships.                                                  | Evidence available; formal acceptance unrecorded | CD-01 image is present.                                                                                                |
| #140 – CD-02                      | Ticketing and payment classes and relationships.                                        | Evidence available; formal acceptance unrecorded | CD-02 image is present.                                                                                                |
| #141 – CD-03                      | Scanner and synchronization classes and relationships.                                  | Evidence available; formal acceptance unrecorded | CD-03 image is present.                                                                                                |
| #142 – CD-04                      | Application services and external integration responsibilities.                         | Evidence available; formal acceptance unrecorded | CD-04 image is present.                                                                                                |
| #143 – Class Diagram Finalization | Review, consistency, exports, and documentation.                                        | Evidence available; formal acceptance unrecorded | Four class diagram images and supporting documentation are present.                                                    |

**Validation Results:**

- The relevant GitHub issues are recorded as closed.
- The class diagram images and documentation are available in the repository.
- The component diagram and editable Draw.io source are available.
- Database-related diagram files are available.

**Product Owner Feedback:**

This section should be updated if meeting notes or direct feedback records are available.

## 6. Product Owner and Stakeholder Feedback

No formal Sprint Review feedback from the Product Owner or additional stakeholders was recorded in the available repository evidence.

**Positive Feedback:**

No formally recorded stakeholder feedback was available.

The repository nevertheless demonstrates progress in organizing and documenting the system's structural design, particularly through the four class diagrams, component architecture, and database design resources.

**Observations and Recommendations:**

The following are recommendations arising from the repository review, not statements attributed to stakeholders:

- Ensure that the class diagrams remain consistent with the database design and sequence diagrams.
- Confirm that the database design includes all expected deliverables, particularly the ERD and relational schema.
- Maintain editable diagram source files alongside exported images.
- Record acceptance decisions against the relevant GitHub issues.
- Document Sprint Review feedback and decisions in the sprint management records.

**New Requirements and Feature Requests:**

No new requirements or feature requests arising specifically from the Sprint Review were documented.

**Priority Assessment:**

Future planning should prioritize resolving any outstanding design inconsistencies, confirming the completeness of database documentation, and preparing the documented architecture for implementation.

## 7. Pending Items and Unfinished Work

The Sprint 2 milestone contains no open issues. However, the absence of open issues does not automatically establish that every expected deliverable has been independently validated.

The following items require confirmation or further documentation:

| ID       | Pending Item                                       | Reason                                                                                                                          | Proposed Action                                                                            |
| -------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| PEND-001 | Formal Product Owner acceptance                    | No acceptance decision recorded in the repository.                                                                              | Obtain and document acceptance.                                                            |
| PEND-002 | ERD and relational schema deliverable verification | Separate files explicitly identified as the ERD and relational schema were not evident in the reviewed database diagram folder. | Verify whether these are included in another project document or require separate exports. |
| PEND-003 | Sprint Review meeting records                      | Attendance, meeting date, and stakeholder feedback were not recorded.                                                           | Complete and approve the meeting minutes.                                                  |
| PEND-004 | Story Point reconciliation                         | Story Point estimates were not available in the reviewed sprint records.                                                        | Confirm whether estimation was performed and update the sprint records if applicable.      |

**Pending Work Guidelines:**

- Items requiring additional work should be reassessed by the Product Owner.
- GitHub issue statuses should reflect the actual state of the work.
- Outstanding technical documentation should be linked to the appropriate backlog issues.
- Any newly identified work should be prioritized before inclusion in a future sprint.

## 8. Product Backlog Updates

No explicit Sprint Review feedback-driven changes to the Product Backlog were recorded.

However, the repository contains additional database design issues created during the sprint period to break down the database documentation work.

| ID     | Backlog Change                                                   | Type           | Priority     | GitHub Issue                                           |
| ------ | ---------------------------------------------------------------- | -------------- | ------------ | ------------------------------------------------------ |
| PB-001 | Database entity identification and analysis                      | Technical Task | Not recorded | [#144](https://github.com/moses-25/M-Entry/issues/144) |
| PB-002 | Entity Relationship Diagram                                      | Technical Task | Not recorded | [#145](https://github.com/moses-25/M-Entry/issues/145) |
| PB-003 | Database schema diagram                                          | Technical Task | Not recorded | [#146](https://github.com/moses-25/M-Entry/issues/146) |
| PB-004 | User and access control database diagram                         | Technical Task | Not recorded | [#147](https://github.com/moses-25/M-Entry/issues/147) |
| PB-005 | Event and ticket management database diagram                     | Technical Task | Not recorded | [#148](https://github.com/moses-25/M-Entry/issues/148) |
| PB-006 | Orders and payments database diagram                             | Technical Task | Not recorded | [#149](https://github.com/moses-25/M-Entry/issues/149) |
| PB-007 | Ticket verification and offline synchronization database diagram | Technical Task | Not recorded | [#150](https://github.com/moses-25/M-Entry/issues/150) |
| PB-008 | Reporting and audit database diagram                             | Technical Task | Not recorded | [#151](https://github.com/moses-25/M-Entry/issues/151) |
| PB-009 | Database constraints, keys, and indexing documentation           | Technical Task | Not recorded | [#152](https://github.com/moses-25/M-Entry/issues/152) |
| PB-010 | Database design review and validation                            | Technical Task | Not recorded | [#153](https://github.com/moses-25/M-Entry/issues/153) |

**Backlog Changes:**

- Database design work was decomposed into more specific issues.
- The additional issues covered entity identification, relationships, schema design, module-specific database diagrams, constraints, and validation.
- These issues were recorded as closed in GitHub.
- They were not assigned to the `Sprint2` milestone and are therefore excluded from the Sprint 2 milestone backlog count.
- No stakeholder-driven priority changes were identified.

**Note:** The database sub-issues provide evidence of task decomposition and tracking. Their creation should not be interpreted as proof that the Product Backlog was changed as a direct result of Sprint Review feedback.

## 9. Agreements and Decisions

No formal Sprint Review agreements or decisions were recorded in the repository.

The following are proposed follow-up actions arising from the documentation review. They are not presented as decisions already approved by the Scrum Team.

| ID      | Agreement / Decision                                                                            | Responsible                     | Expected Date      |
| ------- | ----------------------------------------------------------------------------------------------- | ------------------------------- | ------------------ |
| DEC-001 | Confirm formal Product Owner acceptance of the Sprint 2 design deliverables.                    | Product Owner                   | To be agreed       |
| DEC-002 | Verify that the database documentation includes the ERD and relational schema deliverables.     | Scrum Master / Development Team | To be agreed       |
| DEC-003 | Ensure future sprint reviews include documented attendance, feedback, and acceptance decisions. | Scrum Master                    | Next Sprint Review |

**General Agreements:**

No confirmed agreements regarding releases, new requirements, or upcoming sprint commitments were available in the reviewed records.

The proposed actions above should be reviewed and formally accepted by the relevant team members before being treated as official decisions.

## 10. Release and Delivery Assessment

The Sprint 2 deliverables primarily consist of system design and technical documentation. The reviewed repository evidence does not establish that a deployable application increment was released during this sprint.

**Release Status:**

Not Ready for Production. The reviewed Sprint 2 evidence demonstrates documentation and design progress, not a verified production release.

**Version:** No release version recorded.

**Release Notes:**

The Sprint 2 repository activity included:

- Updates to project documentation.
- Updates to sequence diagram documentation.
- Updates to component architecture documentation.
- Updates to activity diagram documentation.
- Completion and documentation of four UML class diagrams.
- Completion and organization of database-related design diagrams.
- Addition of sprint management record folders and placeholder files.

**Deployment Information:**

- Deployment Environment: Not recorded.
- Deployment URL: Not recorded.
- Release Date: Not recorded.
- Related Pull Requests: No pull requests identified.
- Known Issues: Formal acceptance and release readiness have not been documented. The completeness of the separate ERD and relational schema deliverables requires confirmation.

**Release Decisions:**

No Product Owner release approval or deployment decision was recorded.

The available evidence supports treating Sprint 2 as a documentation and system-design milestone rather than a production software release.

## 11. Sprint Review Summary

Sprint 2 focused on completing outstanding documentation work and advancing the structural design of the M-Entry event ticketing and management system.

The GitHub milestone recorded 14 issues, all of which were closed. The repository contains the main supporting design deliverables, including a component architecture diagram, four UML class diagrams, class diagram documentation, and nine database-related diagram images.

The sprint also recorded development activity through commits updating project documentation, sequence diagrams, component documentation, activity documentation, class documentation, and database diagrams.

Although the GitHub milestone shows no remaining open issues, formal Product Owner acceptance, Story Point reconciliation, and meeting attendance were not recorded. These items should be confirmed before the review is treated as fully approved.

**Delivered Value:**

The sprint strengthened the technical design foundation of M-Entry. The available diagrams and documentation provide a clearer reference for the system's domain structure, application services, data relationships, ticketing workflows, and offline scanning architecture.

This documentation is intended to guide subsequent implementation and reduce inconsistencies between the system's requirements, architecture, and database design.

**Main Achievements:**

1. Completed and documented four UML class diagrams covering the core domain, ticketing and payment, scanner and synchronization, and application services.
2. Added and organized component architecture and database design resources in the repository.
3. Closed all 14 issues assigned to the Sprint 2 GitHub milestone.

**Outstanding Items:**

1. Formal Product Owner acceptance and validation of the Sprint 2 deliverables.
2. Confirmation of the ERD and relational schema deliverables.
3. Completion and approval of the formal Sprint Review meeting records.

**Priority for the Next Sprint:**

The next sprint should use the completed design documentation as a reference for progressing towards implementation. The team should prioritize confirming the database design, translating the documented architecture into implementation tasks, and maintaining traceability between requirements, design artefacts, and development issues.

**Product Owner Final Assessment:**

A formal Product Owner assessment was not available in the reviewed repository records.

This section remains subject to confirmation by the Product Owner.

---

## 12. Approval and Attendance Confirmation

Formal attendance and approval records were not available when this document was prepared.

| Participant                   | Role                            | Approval / Confirmation           | Date       |
| ----------------------------- | ------------------------------- | --------------------------------- | ---------- |
| Cristian Camilo (Cristianco9) | Project Reviewer / Instructor   | Approved / Confirmed confirmation | 2026-11-27 |
| Moses Otieno Ochieng          | Scrum Master and Sole Developer | Approved / Confirmed              | 2026-11-27 |

---

## Document Control

| Field          | Description                                             |
| -------------- | ------------------------------------------------------- |
| Document Title | Sprint Review Meeting Minutes – Sprint 02               |
| Document Code  | ACT-SR-002                                              |
| Version        | 1.0                                                     |
| Project        | M-Entry (Mobile Entry)                                  |
| Organization   | PrimeTek Africa - Codecamp Academy                      |
| Program        | Advanced Full-Stack Software Development                |
| Prepared By    | Moses Otieno Ochieng, - Scrum Master and sole Developer |
| Last Updated   | 2026-11-27                                              |

**End of Document**
