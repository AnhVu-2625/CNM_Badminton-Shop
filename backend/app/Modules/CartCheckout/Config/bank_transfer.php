<?php

// The shop account shown to customers who pay by bank transfer. Leave it empty to switch the method off.
return [
    'bank' => env('BANK_TRANSFER_BANK'),
    'account_number' => env('BANK_TRANSFER_ACCOUNT_NUMBER'),
    'account_name' => env('BANK_TRANSFER_ACCOUNT_NAME'),
];
