variable "aws_region" {
  description = "AWS deployment region"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Project name"
  type        = string
  default     = "revamp-devops"
}

variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.small"
}

variable "ssh_allowed_cidr" {
  description = "Your public IP address in CIDR format, allowed to SSH"
  type        = string
}

variable "app_port" {
  description = "Nginx application port"
  type        = number
  default     = 8080
}
