package vn.edu.fpt.fbus.admin.dto;

import jakarta.validation.constraints.Size;

public record ResetStrikeRequest(
        @Size(max = 500, message = "Lý do tối đa 500 ký tự")
        String reason
) {}
