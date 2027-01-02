use std::path::Path;
use wingethub_core::{
    read_args, safe_url, valid_id, Catalog, ExternalPackage, Operation, ReadOperation,
};

#[test]
fn real_catalog_is_compatible() {
    let c = Catalog::bundled().unwrap();
    assert_eq!(c.schema_version, 1);
    assert!(c.categories.len() >= 21);
    assert!(c.applications.len() >= 154);
    assert!(c.applications.iter().any(|a| a.name == "Notepad++"));
    assert!(c.website("Google Chrome").unwrap().starts_with("https://"));
}

#[test]
fn exact_and_store_source_and_dependency() {
    let c = Catalog::bundled().unwrap();
    let dir = Path::new("cache folder");
    let result = c
        .plan(
            &[
                "Google Chrome".into(),
                "WhatsApp".into(),
                "foobar2000".into(),
                "foobar2000".into(),
            ],
            Operation::Install,
            dir,
        )
        .unwrap();
    assert_eq!(result.len(), 4);
    assert_eq!(
        result[0].args,
        [
            "install",
            "--id",
            "Google.Chrome",
            "--exact",
            "--source",
            "winget",
            "--no-upgrade",
            "--disable-interactivity"
        ]
    );
    assert_eq!(
        result[1].args,
        [
            "install",
            "--id",
            "9NKSQGP7F2NH",
            "--exact",
            "--source",
            "msstore",
            "--no-upgrade",
            "--disable-interactivity"
        ]
    );
    assert_eq!(result[3].args[2], "PeterPawlowski.foobar2000.EncoderPack");
}

#[test]
fn operation_arguments_are_separate() {
    let c = Catalog::bundled().unwrap();
    let dir = Path::new("cache folder");
    let names = ["7-Zip".into()];
    let download = c.plan(&names, Operation::Download, dir).unwrap();
    let args = &download[0].args;
    assert_eq!(
        &args[..7],
        [
            "download",
            "--id",
            "7zip.7zip",
            "--exact",
            "--source",
            "winget",
            "--download-directory"
        ]
    );
    assert_eq!(Path::new(&args[7]), dir.join("7zip.7zip"));
    assert_eq!(args[8], "--disable-interactivity");
    assert_eq!(
        c.plan(&names, Operation::Uninstall, dir).unwrap()[0].args,
        [
            "uninstall",
            "--id",
            "7zip.7zip",
            "--exact",
            "--source",
            "winget",
            "--disable-interactivity"
        ]
    );
    assert!(!c.plan(&names, Operation::Upgrade, dir).unwrap()[0]
        .args
        .contains(&"--include-unknown".into()));
}

#[test]
fn app_installer_can_be_upgraded_from_the_catalog() {
    let c = Catalog::bundled().unwrap();
    assert!(c
        .applications
        .iter()
        .any(|a| a.name == "App Installer" && a.id.as_deref() == Some("Microsoft.AppInstaller")));
    let plans = c
        .plan(
            &["App Installer".into()],
            Operation::Upgrade,
            Path::new("cache"),
        )
        .unwrap();
    assert_eq!(plans.len(), 1);
    assert_eq!(plans[0].id, "Microsoft.AppInstaller");
    assert_eq!(plans[0].source, "winget");
    assert_eq!(
        plans[0].args,
        [
            "upgrade",
            "--id",
            "Microsoft.AppInstaller",
            "--exact",
            "--source",
            "winget",
            "--disable-interactivity"
        ]
    );
}

#[test]
fn source_agreement_flag_is_opt_in() {
    let c = Catalog::bundled().unwrap();
    let dir = Path::new("cache");
    for operation in [
        Operation::Install,
        Operation::Upgrade,
        Operation::Uninstall,
        Operation::Download,
    ] {
        let default = c.plan(&["7-Zip".into()], operation, dir).unwrap();
        assert!(!default[0]
            .args
            .contains(&"--accept-source-agreements".into()));
        let accepted = c
            .plan_with_agreements(&["7-Zip".into()], operation, dir, true)
            .unwrap();
        assert!(accepted[0]
            .args
            .contains(&"--accept-source-agreements".into()));
        assert!(!accepted[0]
            .args
            .contains(&"--accept-package-agreements".into()));
    }
}

#[test]
fn catalog_external_upgrades_use_validated_id_and_source() {
    let c = Catalog::bundled().unwrap();
    let dir = Path::new("cache");
    let external = ExternalPackage {
        name: "Taşınabilir Araç".into(),
        id: "Vendor.ExternalTool".into(),
        source: "winget".into(),
    };
    let plans = c
        .plan_requests(
            &[],
            std::slice::from_ref(&external),
            Operation::Upgrade,
            dir,
            false,
        )
        .unwrap();
    assert_eq!(plans.len(), 1);
    assert_eq!(plans[0].name, "Taşınabilir Araç");
    assert_eq!(
        plans[0].args,
        [
            "upgrade",
            "--id",
            "Vendor.ExternalTool",
            "--exact",
            "--source",
            "winget",
            "--disable-interactivity"
        ]
    );
    assert!(c
        .plan_requests(
            &["7-Zip".into()],
            std::slice::from_ref(&external),
            Operation::Upgrade,
            dir,
            false
        )
        .unwrap()
        .iter()
        .any(|plan| plan.id == "7zip.7zip"));
    let accepted = c
        .plan_requests(
            &[],
            std::slice::from_ref(&external),
            Operation::Upgrade,
            dir,
            true,
        )
        .unwrap();
    assert!(accepted[0]
        .args
        .contains(&"--accept-source-agreements".into()));
    assert!(c
        .plan_requests(
            &[],
            &[ExternalPackage {
                source: "evil".into(),
                ..external.clone()
            }],
            Operation::Upgrade,
            dir,
            false
        )
        .is_err());
    assert!(c
        .plan_requests(
            &[],
            &[ExternalPackage {
                id: "--override".into(),
                ..external.clone()
            }],
            Operation::Upgrade,
            dir,
            false
        )
        .is_err());
    assert!(c
        .plan_requests(
            &[],
            std::slice::from_ref(&external),
            Operation::Install,
            dir,
            false
        )
        .is_err());
    assert!(c
        .plan_requests(&[], &[], Operation::Upgrade, dir, false)
        .is_err());
}

#[test]
fn non_packages_and_unknown_names_cannot_be_planned() {
    let c = Catalog::bundled().unwrap();
    for name in ["Monochrome", "CTT WinUtil", "--override", "missing"] {
        assert!(c
            .plan(&[name.into()], Operation::Install, Path::new("cache"))
            .is_err());
    }
    assert!(c.plan(&[], Operation::Install, Path::new("cache")).is_err());
}

#[test]
fn rejects_catalog_injection_and_bad_schema() {
    let input = include_str!("../../../catalog.json");
    // JSON mutation is independent of formatting.
    let mut json: serde_json::Value = serde_json::from_str(input).unwrap();
    json["SchemaVersion"] = 2.into();
    assert!(Catalog::parse(&json.to_string()).is_err());
    json["SchemaVersion"] = 1.into();
    json["Applications"][0]["InstallArguments"] = serde_json::json!([
        "install",
        "-e",
        "--id",
        "Google.Chrome",
        "--override",
        "evil"
    ]);
    assert!(Catalog::parse(&json.to_string()).is_err());
    json["Applications"][0]["InstallArguments"] =
        serde_json::json!(["install", "-e", "--id", "Other.Id"]);
    assert!(Catalog::parse(&json.to_string()).is_err());
}

#[test]
fn reject_malformed_ids_and_urls() {
    for id in ["", "--id", "a b", "a;whoami", "abc&def", "a/b"] {
        assert!(!valid_id(id));
    }
    assert!(valid_id("Notepad++.Notepad++"));
    for url in [
        "javascript:alert(1)",
        "file:///C:/Windows",
        "https://user@example.org",
        "http://example.org",
    ] {
        assert!(!safe_url(url));
    }
    assert!(safe_url("https://example.org"));
}

#[test]
fn read_commands_are_not_mutating_or_accepting_agreements() {
    assert_eq!(read_args(ReadOperation::Version), ["--version"]);
    assert_eq!(
        read_args(ReadOperation::Installed),
        ["list", "--disable-interactivity"]
    );
    assert_eq!(
        read_args(ReadOperation::Updates),
        [
            "list",
            "--upgrade-available",
            "--include-unknown",
            "--disable-interactivity"
        ]
    );
}
