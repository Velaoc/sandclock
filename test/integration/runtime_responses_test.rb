require "test_helper"

class RuntimeResponsesTest < ActionDispatch::IntegrationTest
  test "preview noindex wraps normal health and error responses" do
    with_env(
      "VELA_HOLODEX_PREVIEW" => "1",
      "APP_HOST" => "https://daily.holodex.test",
      "SMTP_ADDRESS" => nil
    ) do
      get root_path
      assert_equal "noindex", response.headers["X-Robots-Tag"]

      get rails_health_check_path
      assert_response :success
      assert_equal "noindex", response.headers["X-Robots-Tag"]

      get "/healthcheck"
      assert_response :success
      assert_equal "noindex", response.headers["X-Robots-Tag"]

      get "/this-route-does-not-exist"
      assert_response :not_found
      assert_equal "noindex", response.headers["X-Robots-Tag"]
    end
  end

  test "non-preview responses do not carry preview noindex" do
    get root_path

    assert_nil response.headers["X-Robots-Tag"]
  end


  # SPEC M9.2 puts every generated link on the APP_HOST origin, not only the
  # ones a mailer renders. A controller-triggered mail and the mailer itself
  # must agree even while the request carries a different Host.
  test "APP_HOST is the host of controller-triggered mail links alike" do
    owner = users(:confirmed)
    organization = Organizations::Organization.create!(name: "Runtime Links")
    Organizations::Membership.create!(user: owner, organization: organization, role: "owner")

    host! "attacker.invalid"
    with_env("APP_HOST" => "https://links.canonical.example") do
      post user_session_path, params: { user: { email: owner.email, password: "correct horse battery" } }
      post organizations.switch_organization_path(organization)

      ActionMailer::Base.deliveries.clear
      perform_enqueued_jobs do
        post organizations.organization_invitations_path,
          params: { invitation: { email: "guest@example.com", role: "member" } }
      end

      mail = ActionMailer::Base.deliveries.last
      assert mail
      assert_includes mail.body.encoded, "https://links.canonical.example/invitations/mail/"
      assert_no_match(/attacker\.invalid/, mail.body.encoded)
    end
  end
end
