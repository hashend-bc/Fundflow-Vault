// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/// @title FundFlow
/// @author OpenAI
/// @notice A decentralized ETH vault that splits incoming deposits into user credit and a treasury fee.
/// @dev Uses OpenZeppelin Ownable and Pausable for administration and circuit breaking.
contract FundFlow is Ownable, Pausable {
    /// @notice Treasury wallet that receives protocol fees.
    address public treasury;

    /// @notice Fee charged on each deposit in basis points.
    /// @dev 500 basis points equals 5%.
    uint256 public feeBasisPoints;

    /// @notice Tracks the withdrawable ETH balance of each depositor.
    mapping(address => uint256) public balances;

    /// @notice Maximum fee allowed in basis points.
    /// @dev 1000 basis points equals 10%.
    uint256 public constant MAX_FEE_BPS = 1000;

    /// @notice Emitted when a user deposits ETH into the vault.
    /// @param user The address that made the deposit.
    /// @param gross The total ETH sent with the transaction.
    /// @param fee The portion forwarded to the treasury.
    /// @param net The portion credited to the user's vault balance.
    event Deposited(address indexed user, uint256 gross, uint256 fee, uint256 net);

    /// @notice Emitted when a user withdraws ETH from the vault.
    /// @param user The address that withdrew ETH.
    /// @param amount The amount withdrawn.
    event Withdrawn(address indexed user, uint256 amount);

    /// @notice Emitted when the treasury address is updated.
    /// @param newTreasury The new treasury address.
    event TreasuryUpdated(address indexed newTreasury);

    /// @notice Emitted when the deposit fee is updated.
    /// @param newFeeBasisPoints The new fee in basis points.
    event FeeUpdated(uint256 newFeeBasisPoints);

    /// @notice Creates a new FundFlow vault.
    /// @param _treasury The treasury address that receives deposit fees.
    /// @param _feeBasisPoints The fee in basis points charged on each deposit.
    constructor(address _treasury, uint256 _feeBasisPoints) {
        require(_treasury != address(0), "Treasury cannot be zero address");
        require(_feeBasisPoints <= MAX_FEE_BPS, "Fee exceeds maximum");

        treasury = _treasury;
        feeBasisPoints = _feeBasisPoints;
    }

    /// @notice Deposits ETH into the vault and forwards the fee to the treasury.
    /// @dev Reverts if called while paused or when no ETH is sent.
    function deposit() external payable whenNotPaused {
        require(msg.value > 0, "Deposit value must be greater than zero");

        uint256 fee = (msg.value * feeBasisPoints) / 10_000;
        uint256 net = msg.value - fee;

        balances[msg.sender] += net;

        (bool feeSent, ) = treasury.call{value: fee}("");
        require(feeSent, "Fee transfer failed");

        emit Deposited(msg.sender, msg.value, fee, net);
    }

    /// @notice Withdraws ETH from the sender's credited balance.
    /// @dev Uses the checks-effects-interactions pattern to reduce reentrancy risk.
    /// @param amount The amount of ETH to withdraw.
    function withdraw(uint256 amount) external whenNotPaused {
        require(amount > 0, "Withdraw amount must be greater than zero");
        require(amount <= balances[msg.sender], "Insufficient balance");

        balances[msg.sender] -= amount;

        (bool sent, ) = msg.sender.call{value: amount}("");
        require(sent, "Withdraw transfer failed");

        emit Withdrawn(msg.sender, amount);
    }

    /// @notice Updates the treasury address.
    /// @param _treasury The new treasury address.
    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Treasury cannot be zero address");
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    /// @notice Updates the protocol fee in basis points.
    /// @param _feeBasisPoints The new fee in basis points.
    function setFee(uint256 _feeBasisPoints) external onlyOwner {
        require(_feeBasisPoints <= MAX_FEE_BPS, "Fee exceeds maximum");
        feeBasisPoints = _feeBasisPoints;
        emit FeeUpdated(_feeBasisPoints);
    }

    /// @notice Pauses deposits and withdrawals.
    /// @dev Only the owner can pause the vault.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Unpauses deposits and withdrawals.
    /// @dev Only the owner can unpause the vault.
    function unpause() external onlyOwner {
        _unpause();
    }
}
