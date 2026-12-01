package vn.edu.fpt.fbus.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateAppealRequest(
        @NotBlank(message = "Vui lòng nhập lý do")
        @Size(min = 10, max = 500, message = "Lý do phải từ 10 đến 500 ký tự")
        String reason
) {}
