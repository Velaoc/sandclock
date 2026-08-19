# frozen_string_literal: true

module Foundation
  # The Sandclock home page: a guest can start, watch, and finish an
  # hourglass timer without an account. Signed-in visitors may persist a
  # finished run (framework-provided optional actor).
  class HomeController < ApplicationController
    def show
      @recent_sessions = TimerSession.where(user: current_user).order(created_at: :desc).limit(5) if user_signed_in?
    end

    def create
      duration = params[:duration_minutes].to_i
      unless TimerSession::DURATIONS_MINUTES.include?(duration)
        redirect_to root_path, alert: "Choose 5, 30, or 60 minutes."
        return
      end

      started_at = Time.current
      session = TimerSession.new(
        user: user_signed_in? ? current_user : nil,
        duration_minutes: duration,
        started_at: started_at,
        ends_at: started_at + duration.minutes,
        status: "running"
      )
      session.save!

      respond_to do |format|
        format.json { render json: { ok: true } }
        format.html { redirect_to root_path }
      end
    end
  end
end
