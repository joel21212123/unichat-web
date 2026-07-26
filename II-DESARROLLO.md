# II. DEVELOPMENT

This section presents the design and implementation process of UniChat, a web-based integrated communication platform for the university environment, structured according to the five stages of the Design Thinking methodology: Empathize, Define, Ideate, Prototype, and Evaluate. Each stage is examined through an analytical approach that connects the technological decisions adopted during development with the objectives of digital transformation and institutional competitiveness that guided the project.

## 1. Empathize

The Empathize stage represented the starting point of the design process and focused on gaining a comprehensive understanding of the communication needs, behaviors, and frustrations experienced by the three primary stakeholders within the university ecosystem: students, faculty members, and administrative staff. To achieve this, direct observation and contextual analysis were conducted in Peruvian higher education institutions, complemented by a review of specialized literature addressing the use of digital communication platforms in academic environments.

From the students' perspective, it was identified that academic communication is highly fragmented. A single student commonly relies on multiple platforms simultaneously: WhatsApp groups for course coordination, Telegram direct messages for discussions with classmates, personal email accounts for administrative procedures, and social media for unofficial institutional announcements. This fragmentation creates a significant cognitive burden, complicates the retrieval of relevant information during critical situations—such as examination schedules or last-minute announcements—and blurs the distinction between formal academic communication and informal social interaction. These observations are supported by Rafique, Iqbal, and Ashraf (2023), who report that although consumer messaging applications provide immediacy, they also introduce ambiguity in communication roles and reduce the clarity of academic information exchange.

Faculty members face additional communication challenges. Beyond interacting with students, instructors require efficient channels for collaboration with colleagues, dissemination of teaching materials, publication of course announcements, and communication with administrative departments. Within the observed context, these activities are performed using an improvised combination of tools—including WhatsApp broadcast lists, cloud storage services, and lengthy email threads—that were never designed for educational environments. Consequently, these fragmented workflows consume valuable time while lacking institutional mechanisms capable of guaranteeing that important information reaches every intended recipient, a fundamental requirement for maintaining teaching quality and academic coordination.

Administrative personnel experience similar difficulties. Institutional announcements, enrollment notices, official communications, and administrative procedures are frequently distributed through non-institutional channels that provide neither guaranteed delivery nor audience segmentation, while also lacking communication traceability. This operational reality is documented by Fernández et al. (2023), whose multivocal review on digital transformation in higher education identifies the absence of integrated institutional communication platforms as one of the most widespread yet least addressed challenges faced by universities. Collectively, these findings reveal a common pattern: university communication currently operates without a unified digital ecosystem capable of addressing the specific requirements of each institutional role while ensuring the levels of formality, traceability, and institutional control demanded by academic environments.

## 2. Define

Based on the findings obtained during the Empathize stage, the next step consisted of defining the core problem addressed by the project. Rather than merely acknowledging communication fragmentation, this stage sought to understand its systemic implications for digital transformation and institutional competitiveness within higher education.

The central problem can be defined as follows: higher education institutions lack an integrated institutional communication platform specifically designed for academic environments that enables formal, traceable, and role-oriented interaction among students, faculty members, and administrative staff. As a consequence, university stakeholders rely on consumer-oriented communication tools such as WhatsApp, Telegram, and personal email services. Although these applications provide basic messaging capabilities, they fail to satisfy the requirements of institutional environments, where communication demands formality, controlled access, audience segmentation, persistent information storage, and auditing capabilities.

Within the Peruvian context, this limitation is particularly significant because digital transformation initiatives have primarily focused on academic management systems—such as enrollment, grading, and curriculum management—while overlooking communication as a strategic component of the university experience.

The absence of an institutional communication platform directly hinders universities' ability to advance their digital transformation processes. As discussed by Díaz-García et al. (2022), digitalization in higher education has evolved beyond the simple adoption of technological tools toward a comprehensive reconfiguration of organizational structures and communication processes. Consequently, lacking a dedicated institutional communication solution represents a structural gap that limits digital maturity.

From a competitiveness perspective, the implications are equally relevant. Guzmán-Delgado and Pico-Valencia (2024) argue that universities adopting smart campus models through the integration of information technologies into their core institutional processes achieve significant improvements in operational efficiency and competitive differentiation. Institutions that fail to provide secure, integrated, and institutionally managed communication environments are therefore placed at a disadvantage compared to universities that have successfully incorporated communication infrastructure as a strategic component of their educational value proposition.

As a result, the design challenge guiding this project can be summarized by the following research question:

How can a web-based integrated communication platform be designed, using modern technologies and a user-centered architecture, to address the distinct communication needs of university stakeholders while strengthening institutional communication, supporting digital transformation, and improving the competitiveness of Peruvian universities?

This research question established the project's scope and provided the conceptual foundation for the subsequent Ideate stage.

## 3. Prototype

The Prototype stage consisted of transforming the design decisions defined during the ideation phase into a concrete, functional, scalable, and maintainable software implementation. The development of UniChat is built upon a modern technology stack selected according to four primary criteria: performance, scalability, security, and suitability for a real-time communication platform designed specifically for higher education institutions.

On the frontend, UniChat is developed using React 19 with TypeScript as its primary component framework. TypeScript was chosen to provide strong type safety throughout an application composed of numerous interconnected modules and complex data models spanning multiple database schemas. Static typing minimizes runtime errors while improving maintainability and facilitating collaborative development.

The application uses Vite as its build tool due to its fast development server, incremental compilation, and native support for ES modules, significantly reducing build times and improving developer productivity.

The user interface is implemented with Tailwind CSS, adopting a utility-first design system based on CSS custom properties. This approach enables multiple visual contexts—including the default dark theme, academic mode, personal mode, and administrative mode—without duplicating styling rules while maintaining visual consistency throughout the platform.

Animations and interactive transitions are implemented using Framer Motion, providing smooth user interactions without compromising application performance.

The backend infrastructure is entirely powered by Supabase, which integrates PostgreSQL, authentication, file storage, Edge Functions, and real-time communication services into a unified Backend-as-a-Service (BaaS) platform.

The PostgreSQL database follows a domain-driven organization, separating the application's functionality into dedicated schemas, including identity, academic management, chat, social interaction, operations, and security. This organization improves maintainability while allowing security policies to be applied independently across different domains.

Access control is enforced through Row Level Security (RLS) policies, ensuring that users can only access information authorized by their role and institutional context.

Real-time messaging is implemented using Supabase Realtime, leveraging PostgreSQL change subscriptions (postgres_changes) to instantly propagate inserts, updates, and deletions from the database to connected clients. Only the tables requiring immediate synchronization are published through Realtime channels, reducing unnecessary network traffic while maintaining application responsiveness.

Voice and video communication is integrated through LiveKit, with secure access tokens generated by Supabase Edge Functions. Peer-to-peer signaling is coordinated using Supabase Broadcast channels, providing low-latency communication while keeping the signaling infrastructure integrated with the rest of the backend.

To improve platform security, uploaded files undergo a validation workflow before storage. The client first computes a SHA-256 hash, which is analyzed through a Supabase Edge Function connected to the VirusTotal API. Files are uploaded only after successfully passing the verification process, preventing potentially malicious content from entering the platform.

The application adopts a feature-based architecture, where every major module—including authentication, messaging, academic management, administration, notifications, profiles, and contacts—contains its own domain model, service layer, business logic, and presentation components.

Each feature follows an internal layered organization composed of:

Model (model.ts): defines domain entities, data structures, and validation rules.
Service (service.ts): centralizes all database interactions through the Supabase client.
Controller (hooks.ts): encapsulates business logic and state management using React Hooks.
View (view/*.tsx, components/): implements the user interface while remaining independent of data access logic.

This separation of responsibilities minimizes coupling between modules, facilitates concurrent development by multiple team members, and allows new functionality to be incorporated with minimal impact on existing features.

Global application state is managed through dedicated React Context providers—including SessionProvider, ContextProvider, and CallProvider—which distribute shared information such as user sessions, active academic or personal contexts, and voice/video call states across the application without requiring excessive prop drilling.

Overall, the adopted architecture promotes scalability, maintainability, and modularity while supporting the long-term evolution of the platform as new academic and communication features are introduced.

## 4. Evaluate

The evaluation of UniChat is conducted from three complementary perspectives: technical feasibility, social impact within the Peruvian higher education context, and alignment with the United Nations Sustainable Development Goals (SDGs) 4 and 9. Rather than simply verifying whether the project objectives were achieved, this evaluation examines the conditions that make UniChat a sustainable, relevant, and scalable solution for university communication.

From a technical perspective, UniChat is built upon widely adopted open-source technologies supported by active development communities, including React, TypeScript, PostgreSQL, and Vite. Additionally, the platform leverages Supabase, a Backend-as-a-Service solution that provides authentication, database management, storage, serverless functions, and real-time communication within a unified ecosystem. Its generous free tier significantly lowers the adoption barrier for educational institutions with limited technological resources.

The feature-based architecture described during the prototyping stage enables the platform to evolve incrementally. New functionalities can be incorporated as independent modules without requiring major modifications to the existing codebase, facilitating long-term maintenance and continuous development.

Likewise, the database organization into independent schemas allows universities to deploy customized instances of the platform according to their institutional requirements—for example, configuring specific institutional email domains through environment variables—while preserving the integrity of the application's core architecture. Version-controlled database migrations guarantee that the complete database schema can be reproduced consistently across different environments, ensuring reliability throughout deployment, maintenance, and future upgrades.

Overall, the technological decisions adopted throughout the project were not based on temporary development trends but on a careful evaluation of scalability, maintainability, security, and suitability for a real-time university communication platform.

From a social perspective, UniChat addresses a communication challenge that affects virtually every member of the university community. In Peru, where digital transformation initiatives have progressed unevenly across higher education institutions and technological resources are often limited, an integrated communication platform built on open technologies and low-cost cloud services represents a practical and sustainable alternative for reducing the digital communication gap.

Institutional communication is strengthened through mechanisms such as verified institutional identities, traceable interactions, role-based permissions, and audience segmentation. These features contribute to greater transparency, equal access to academic information, and an improved university experience. As discussed by Mena-Guacas et al. (2024), these characteristics positively influence academic collaboration while promoting the development of students' digital competencies.

Regarding the United Nations Sustainable Development Goals (SDGs), UniChat directly contributes to SDG 4 – Quality Education by providing digital infrastructure that enhances communication and collaboration within higher education institutions. The platform improves equitable access to academic and administrative information while fostering inclusive learning environments supported by modern digital technologies. Rather than replacing educational processes, UniChat creates the technological conditions that enable them to operate more efficiently, formally, and collaboratively.

At the same time, the project supports SDG 9 – Industry, Innovation and Infrastructure by promoting resilient technological infrastructure within the educational sector, encouraging innovation in institutional communication processes, and proposing a scalable solution that can be adopted by universities with relatively low implementation costs. Its modular architecture, cloud-native backend, and open-source technologies provide a solid foundation for future expansion and adaptation to different institutional contexts.

The alignment with both SDGs reflects a broader understanding of technology as an enabler of sustainable development. The project's objective is not merely to introduce new technologies but to apply technological innovation to solve concrete communication challenges that directly influence educational quality, institutional efficiency, and equal access to information.

In conclusion, the application of the Design Thinking methodology throughout the development of UniChat demonstrates that the project is not merely a conceptual exercise but a practical response to a well-documented and relevant problem affecting communication within higher education institutions. The consistency between the Empathize, Define, Ideate, Prototype, and Evaluate stages highlights a rigorous, user-centered design process supported by sound engineering decisions that make the platform technically feasible, socially relevant, and adaptable to the current and future needs of Peruvian universities.

## Conclusion

UniChat demonstrates how a user-centered design methodology combined with modern web technologies can address the communication challenges faced by higher education institutions. By integrating real-time messaging, institutional identity verification, academic management, administrative tools, and collaborative features into a single platform, the project provides a scalable and secure communication ecosystem tailored to university environments.

Beyond its technical implementation, UniChat represents a contribution toward the digital transformation of higher education, offering a practical solution that enhances institutional communication, promotes collaboration, and supports the development of more connected and efficient academic communities.
