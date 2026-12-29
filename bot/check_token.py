"""Read-only: does IG_TOKEN reach the right account, with the right permissions? Prints no token."""
import sys
import publish

NEED = {"instagram_basic", "instagram_content_publish"}
try:
    ig = publish.account()
    print("Account: ok")
    got = {p["permission"] for p in publish.read("me/permissions").get("data", []) if p.get("status") == "granted"}
    print("Publishing permissions:", "ok" if NEED <= got else f"missing {sorted(NEED - got)}")
    print("Insights permission:", "ok" if "instagram_manage_insights" in got else "not yet")
    publish.read(f"{ig}/content_publishing_limit", {"fields": "quota_usage,config"})
    print("Publishing limit can be read: ok")
    sys.exit(0 if NEED <= got else 1)
except (publish.Stop, publish.Unclear) as e:
    print("FAILED:", publish.redact(str(e)))
    sys.exit(1)
