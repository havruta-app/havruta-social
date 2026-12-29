"""Read-only: does IG_TOKEN reach the right account, with the right permissions? Prints no token."""
import sys
import insights
import publish

NEED = {"instagram_basic", "instagram_content_publish"}
try:
    ig = publish.account()
    print("Account: ok")
    got = {p["permission"] for p in publish.read("me/permissions").get("data", []) if p.get("status") == "granted"}
    print("Publishing permissions:", "ok" if NEED <= got else f"missing {sorted(NEED - got)}")
    print("Insights permission:", "ok" if "instagram_manage_insights" in got else "not yet")
    print("Granted:", ", ".join(sorted(got)))
    items = publish.load(publish.LEDGER)["items"]
    if items:  # the real thing, not only the list of permissions
        try:
            ans, why = insights.ask(f"{items[-1]['media_id']}/insights", {"metric": "reach"})
            print("Insights request:", "ok" if ans else why)
        except (insights.NoPermission, insights.BadToken) as e:
            print("Insights request: refused,", e)
    publish.read(f"{ig}/content_publishing_limit", {"fields": "quota_usage,config"})
    print("Publishing limit can be read: ok")
    sys.exit(0 if NEED <= got else 1)
except (publish.Stop, publish.Unclear) as e:
    print("FAILED:", publish.redact(str(e)))
    sys.exit(1)
