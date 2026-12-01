# Backend Spring Boot Conventions

1. **Feature-first sub-packages:** Organize every feature under `vn.edu.fpt.fbus.<feature>` into explicit sub-packages:
   - `controller/` — REST controllers (`@Valid`, routing only)
   - `service/` — business logic & `@Transactional` boundaries
   - `repository/` — Spring Data JPA interfaces (`@Lock(PESSIMISTIC_WRITE)` where needed)
   - `entity/` — JPA `@Entity` classes
   - `enums/` — Java enums mapped to PostgreSQL enums
   - `dto/` — Request/Response Java `record`s
2. **One DTO per file:** Never group multiple DTOs in a single `*Dtos.java` file and never nest request/response records inside controllers or services. Put each DTO in its own file under `<feature>/dto/`.
3. **Database migrations:** Use Flyway in `src/main/resources/db/migration/` with timestamped names `VyyyyMMddHHmm__<short_name>.sql`. Never edit already-applied migrations.
4. **Error handling:** Throw `ApiException(HttpStatus, message)` so `GlobalExceptionHandler` returns `{"error": "..."}`.
