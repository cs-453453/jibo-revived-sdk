# Jibo SDK installer for Pulsar on macOS

The executable installs Pulsar through Homebrew if it cannot find Pulsar in Applications, then installs and patches Jibo SDK 3.9.10 in Pulsar's user packages. It backs up an existing SDK installation before switching folders.

## Install

Use macOS with Git, Node.js and npm. Homebrew is required if Pulsar or Node.js needs to be installed. The bundled simulator uses an Intel Electron build, so Apple silicon requires Rosetta.

Supply your copy of the supported Atom SDK archive and the Jibo 6.4.0 package directory from your firmware copy. The second path must contain both `package.json` and `node_modules/jibo-loader`.

```sh
./install.command /path/to/jibo-sdk-3.9.10.tgz /path/to/firmware/skill/node_modules/jibo
```

With no arguments, the installer looks for the SDK archive in Downloads and the Jibo runtime under `Downloads/JiboOS-10.0.18-master/Skills/jibo-trivia/node_modules/jibo`. Set `PULSAR_HOME` to install into a different Pulsar profile.

The installer pins the published packages from [SDK Packages v1](https://github.com/devsparx/jibo-sdk-recreation/releases/tag/sdk-packages-v1). This repository contains patch data, installer code, dependency manifests and an example. Supply the original SDK and firmware inputs separately.

## Try the simulator

Reload Pulsar and open the `example` directory as a project folder. In **Local** mode, press **Play**. The example displays **Hello, Jibo!** and updates to **Input works!** when clicked. The 2D view fits the skill page inside the simulator window.

For a development robot, use **Jibo → Set Robot IP Address…**. This selects **Remote** mode, which runs the skill window on the Mac and uses the robot's service registry. Remote Play checks `http://ROBOT_IP:8181/registry` and reports a connection failure rather than opening a blank window.

If the registry is unreachable, check the SDK registry service and its network binding using the robot's supported administration interface. A ping reply confirms IP reachability alone.

```sh
curl --noproxy '*' --connect-timeout 4 --fail --show-error \
  http://ROBOT_IP:8181/registry
```
