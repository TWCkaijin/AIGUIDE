export interface StaffVisit {
  visit_id: string
  patient_name: string
  purpose: string
  next_station: { id: string; name: string } | null
  completed: number
  total: number
}

export interface MetricsResponse {
  indicator_a: {
    from: string
    to: string
    from_name: string
    to_name: string
    avg_seconds: number | null
    valid: number
    missing: number
    aborted: number
  }[]
  indicator_b: {
    rate_percent: number | null
    numerator: number
    denominator: number
    missing_log_count: number
  }
}
