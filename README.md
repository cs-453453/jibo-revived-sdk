# Jibo SDK (Revived)

A dedicated Jibo skill editor based on Pulsar. It ships its own editor, launches with a separate profile, and opens a bundled Hello, Jibo example. You can keep a regular Pulsar installation beside it.

## Apps

| Platform | Open after extracting |
| --- | --- |
| macOS, Apple silicon or Intel | `Jibo SDK.app` |
| Windows, x64 | `Jibo SDK.cmd` |
| Linux, x64 | `Jibo SDK` from the extracted folder |

The macOS wrapper is unsigned. Use the system's normal approval process for downloaded apps. Windows and Linux use portable launchers next to the upstream Pulsar executable. On first launch, Windows adds a Start menu shortcut with the Jibo icon. Linux adds an application menu entry when Python 3 is available.

## First launch

The app includes the patched SDK setup and example. Use **Set Up** on macOS, or run the setup launcher in the **SDK Setup** folder on Windows or Linux with the SDK archive and runtime directory as arguments. The setup requires Node.js 22 or newer with npm, Git, tar, curl, the original Atom SDK 3.9.10 archive, and the Jibo 6.4.0 package directory from your firmware copy. The directory must include its `node_modules/jibo-loader` dependency. The release files contain the patches and pinned dependency manifests. Supply the original archive and firmware inputs separately.

```sh
bash "SDK Setup/Set Up Jibo SDK.sh" /path/to/jibo-sdk-3.9.10.tgz /path/to/firmware/skill/node_modules/jibo
```

```bat
"SDK Setup\Set Up Jibo SDK.cmd" "C:\path\to\jibo-sdk-3.9.10.tgz" "C:\path\to\firmware\skill\node_modules\jibo"
```

Reopen the editor after setup. The standalone profile lives at `~/.jibo-sdk-pulsar` and can be overridden with `JIBO_SDK_PROFILE`. The legacy simulator uses x64 Electron and requires Rosetta on Apple silicon. Native parser assets in the supplied SDK archive may be platform-specific. The renderer, SDK setup, and simulator were tested on Apple silicon macOS. Windows, Linux, and Intel macOS packages have build validation and still need runtime testing.

## Try the simulator

In **Local** mode, press **Play** with the example project open. The page displays **Hello, Jibo!** and updates to **Input works!** when clicked. The 2D view fits the page inside the simulator window.

For a development robot, use **Jibo → Set Robot IP Address…**. This selects **Remote** mode, which runs the skill window on your computer and uses the robot's service registry. Remote Play checks `http://ROBOT_IP:8181/registry` before launching. If the registry is unavailable, check the SDK registry service from the robot's supported administration interface.

## Release workflow

The workflow checks upstream stable Pulsar releases every 15 minutes and supports manual dispatch. On its first run it builds the latest stable version. Later runs process releases newer than the latest published Jibo SDK release in version order. One job packages all four platforms and publishes a single GitHub Release, with SHA-256 checksums, after every archive is ready. A retry can resume a draft without creating a duplicate.

The workflow downloads and verifies official [Pulsar releases](https://github.com/pulsar-edit/pulsar/releases). SDK setup pins packages from [SDK Packages v1](https://github.com/devsparx/jibo-sdk-recreation/releases/tag/sdk-packages-v1).

The original macOS-only `install.command` remains available for installing the SDK into an existing regular Pulsar profile.

## Browser edition

The [browser editor](https://cs-453453.github.io/jibo-revived-sdk/) opens, previews, and exports HTML skills. Drafts are stored in the browser. A virtual robot supports simulated speech and gaze. In the skill preview, use `jiboSimulator.speak('Hello')` and `jiboSimulator.look(0.5, -0.25)`. Gaze coordinates range from -1 to 1.

The **Physical Jibo** panel connects directly from a compatible browser to a development robot on the same network. Use a recent Chrome release and grant Local Network Access when prompted. The panel reads the registry and offers an explicit text-to-speech control when the robot advertises that service. Preview code has no access to the physical robot. Use the desktop SDK for native skills and the full simulator.

The release workflow deploys the browser edition to GitHub Pages after each successful desktop release. It also deploys the current edition after a browser-source push or a manual workflow run. The repository's Pages source must be set to **GitHub Actions**.
