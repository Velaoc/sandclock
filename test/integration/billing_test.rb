require "test_helper"

# Sandclock is a single-purpose timer: the SaaS billing surface (pricing,
# Stripe checkout, customer portal) was stripped from the public app. These
# tests pin the removed surface so it cannot quietly regrow.
class BillingTest < ActionDispatch::IntegrationTest
  PASSWORD = "correct horse battery"

  test "pricing and billing routes no longer exist for guests" do
    get "/pricing"
    assert_response :not_found

    get "/billing"
    assert_response :not_found
  end

  test "pricing and billing routes no longer exist for signed-in visitors" do
    post user_session_path, params: { user: { email: users(:confirmed).email, password: PASSWORD } }

    get "/pricing"
    assert_response :not_found

    get "/billing"
    assert_response :not_found

    post "/billing/checkout", params: { plan: "pro", interval: "month" }
    assert_response :not_found

    post "/billing/portal"
    assert_response :not_found
  end

  test "the root page advertises no pricing, billing, or storefront links" do
    get root_path
    assert_response :success
    assert_no_match(/href=["'][^"']*pricing/, response.body)
    assert_no_match(/href=["'][^"']*billing/, response.body)
    assert_no_match(/Get started|Sign in/, response.body)
  end
end
