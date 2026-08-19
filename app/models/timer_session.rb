# frozen_string_literal: true

# A completed hourglass run. Runs are recorded so a user can see what they
# finished; the live timer itself is client-driven (started_at/ends_at are
# captured at start time so a persisted run always reflects the chosen
# duration even if the browser tab was closed before the finish moment).
class TimerSession < ApplicationRecord
  DURATIONS_MINUTES = [ 5, 30, 60 ].freeze
  STATUSES = %w[running finished].freeze

  belongs_to :user, optional: true

  validates :duration_minutes, inclusion: { in: DURATIONS_MINUTES }
  validates :status, inclusion: { in: STATUSES }

  def self.presets
    DURATIONS_MINUTES
  end
end
