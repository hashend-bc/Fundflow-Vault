import { expect } from "chai";
import { ethers } from "hardhat";
import solc from "solc";

const FEE_BPS = 500n;
const MAX_FEE_BPS = 1000n;

function compileReentrantAttacker() {
  const source = `
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IFundFlow {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
    function balances(address user) external view returns (uint256);
}

contract ReentrantAttacker {
    IFundFlow public immutable target;
    bool private attacked;

    constructor(address _target) {
        target = IFundFlow(_target);
    }

    function attack() external payable {
        target.deposit{value: msg.value}();
        uint256 net = target.balances(address(this));
        target.withdraw(net);
    }

    receive() external payable {
        if (!attacked) {
            attacked = true;
            try target.withdraw(1 wei) {
            } catch {
            }
        }
    }
}
`;

  const input = {
    language: "Solidity",
    sources: {
      "ReentrantAttacker.sol": {
        content: source,
      },
    },
    settings: {
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode"]
        }
      }
    }
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input)));

  if (output.errors) {
    const fatalErrors = output.errors.filter((error: { severity: string }) => error.severity === "error");
    expect(fatalErrors).to.deep.equal([]);
  }

  const compiled = output.contracts["ReentrantAttacker.sol"].ReentrantAttacker;
  return {
    abi: compiled.abi,
    bytecode: `0x${compiled.evm.bytecode.object}`,
  };
}

describe("FundFlow", function () {
  async function deployFixture() {
    const [owner, treasury, user, other] = await ethers.getSigners();
    const FundFlow = await ethers.getContractFactory("FundFlow");
    const fundFlow = await FundFlow.deploy(treasury.address, FEE_BPS);
    await fundFlow.waitForDeployment();

    return { owner, treasury, user, other, fundFlow };
  }

  describe("deployment", function () {
    it("sets the treasury, fee, and owner correctly", async function () {
      const { owner, treasury, fundFlow } = await deployFixture();

      expect(await fundFlow.treasury()).to.equal(treasury.address);
      expect(await fundFlow.feeBasisPoints()).to.equal(FEE_BPS);
      expect(await fundFlow.owner()).to.equal(owner.address);
      expect(await fundFlow.MAX_FEE_BPS()).to.equal(MAX_FEE_BPS);
    });
  });

  describe("deposit", function () {
    it("credits the correct net balance, forwards the fee, and emits Deposited", async function () {
      const { treasury, user, fundFlow } = await deployFixture();
      const amount = ethers.parseEther("1");
      const fee = (amount * FEE_BPS) / 10_000n;
      const net = amount - fee;
      const treasuryBalanceBefore = await ethers.provider.getBalance(treasury.address);

      await expect(fundFlow.connect(user).deposit({ value: amount }))
        .to.emit(fundFlow, "Deposited")
        .withArgs(user.address, amount, fee, net);

      expect(await fundFlow.balances(user.address)).to.equal(net);
      expect(await ethers.provider.getBalance(treasury.address)).to.equal(treasuryBalanceBefore + fee);
    });

    it("reverts when paused", async function () {
      const { owner, user, fundFlow } = await deployFixture();
      await fundFlow.connect(owner).pause();

      await expect(fundFlow.connect(user).deposit({ value: ethers.parseEther("1") })).to.be.revertedWith("Pausable: paused");
    });

    it("reverts when value is zero", async function () {
      const { user, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(user).deposit({ value: 0 })).to.be.revertedWith("Deposit value must be greater than zero");
    });
  });

  describe("withdraw", function () {
    it("transfers ETH, decrements balance, emits Withdrawn, and resists reentrancy via CEI", async function () {
      const { user, fundFlow } = await deployFixture();
      const amount = ethers.parseEther("2");
      const fee = (amount * FEE_BPS) / 10_000n;
      const net = amount - fee;

      await fundFlow.connect(user).deposit({ value: amount });
      const userEthBefore = await ethers.provider.getBalance(user.address);
      const tx = await fundFlow.connect(user).withdraw(net);
      const receipt = await tx.wait();
      const gasPrice = receipt?.gasPrice ?? tx.gasPrice ?? 0n;
      const gasCost = (receipt?.gasUsed ?? 0n) * gasPrice;

      await expect(tx).to.emit(fundFlow, "Withdrawn").withArgs(user.address, net);
      expect(await fundFlow.balances(user.address)).to.equal(0n);
      expect(await ethers.provider.getBalance(await fundFlow.getAddress())).to.equal(0n);
      expect(await ethers.provider.getBalance(user.address)).to.equal(userEthBefore + net - gasCost);

      const compiled = compileReentrantAttacker();
      const AttackerFactory = new ethers.ContractFactory(compiled.abi, compiled.bytecode, user);
      const attackerContract = await AttackerFactory.deploy(await fundFlow.getAddress());
      await attackerContract.waitForDeployment();

      const attackAmount = ethers.parseEther("1");
      const attackFee = (attackAmount * FEE_BPS) / 10_000n;
      const attackNet = attackAmount - attackFee;
      await attackerContract.attack({ value: attackAmount });

      expect(await fundFlow.balances(await attackerContract.getAddress())).to.equal(0n);
      expect(await ethers.provider.getBalance(await attackerContract.getAddress())).to.equal(attackNet);
      expect(await ethers.provider.getBalance(await fundFlow.getAddress())).to.equal(0n);
    });

    it("reverts when paused", async function () {
      const { owner, user, fundFlow } = await deployFixture();
      const amount = ethers.parseEther("1");
      await fundFlow.connect(user).deposit({ value: amount });
      const withdrawable = await fundFlow.balances(user.address);
      await fundFlow.connect(owner).pause();

      await expect(fundFlow.connect(user).withdraw(withdrawable)).to.be.revertedWith("Pausable: paused");
    });

    it("reverts if the amount exceeds the user's balance", async function () {
      const { user, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(user).withdraw(ethers.parseEther("1"))).to.be.revertedWith("Insufficient balance");
    });
  });

  describe("setTreasury", function () {
    it("allows the owner to update the treasury", async function () {
      const { owner, other, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(owner).setTreasury(other.address))
        .to.emit(fundFlow, "TreasuryUpdated")
        .withArgs(other.address);

      expect(await fundFlow.treasury()).to.equal(other.address);
    });

    it("reverts for non-owners", async function () {
      const { user, other, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(user).setTreasury(other.address)).to.be.revertedWith("Ownable: caller is not the owner");
    });

    it("reverts for the zero address", async function () {
      const { owner, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(owner).setTreasury(ethers.ZeroAddress)).to.be.revertedWith("Treasury cannot be zero address");
    });
  });

  describe("setFee", function () {
    it("allows the owner to update the fee", async function () {
      const { owner, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(owner).setFee(250))
        .to.emit(fundFlow, "FeeUpdated")
        .withArgs(250);

      expect(await fundFlow.feeBasisPoints()).to.equal(250n);
    });

    it("reverts when fee exceeds 1000 basis points", async function () {
      const { owner, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(owner).setFee(1001)).to.be.revertedWith("Fee exceeds maximum");
    });

    it("reverts for non-owners", async function () {
      const { user, fundFlow } = await deployFixture();
      await expect(fundFlow.connect(user).setFee(250)).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });

  describe("pause and unpause", function () {
    it("only allows the owner to pause and unpause, and blocks deposits and withdrawals while paused", async function () {
      const { owner, user, fundFlow } = await deployFixture();
      const amount = ethers.parseEther("1");

      await expect(fundFlow.connect(user).pause()).to.be.revertedWith("Ownable: caller is not the owner");
      await expect(fundFlow.connect(user).unpause()).to.be.revertedWith("Ownable: caller is not the owner");

      await fundFlow.connect(user).deposit({ value: amount });
      const withdrawable = await fundFlow.balances(user.address);

      await expect(fundFlow.connect(owner).pause()).to.emit(fundFlow, "Paused").withArgs(owner.address);
      await expect(fundFlow.connect(user).deposit({ value: amount })).to.be.revertedWith("Pausable: paused");
      await expect(fundFlow.connect(user).withdraw(withdrawable)).to.be.revertedWith("Pausable: paused");
      await expect(fundFlow.connect(owner).unpause()).to.emit(fundFlow, "Unpaused").withArgs(owner.address);
    });
  });
});
