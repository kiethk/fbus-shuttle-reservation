package vn.edu.fpt.fbus.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReviewAppealRequest(
        @NotBlank(message = "Thiếu action (APPROVE hoặc REJECT)") String action,
        @Size(max = 500) String adminNote
) {}
