function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

// Same state gets CGST + SGST; interstate gets IGST
function calculateLineGST({ quantity, rate, discountPercent = 0, gstRate = 0, isInterstate = false }) {
  const gross = round2(Number(quantity) * Number(rate));
  const discountAmount = round2((gross * Number(discountPercent)) / 100);
  const taxableAmount = round2(gross - discountAmount);
  const totalTax = round2((taxableAmount * Number(gstRate)) / 100);

  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (isInterstate) {
    igst = totalTax;
  } else {
    cgst = round2(totalTax / 2);
    sgst = round2(totalTax - cgst);
  }

  return {
    gross,
    discountAmount,
    taxableAmount,
    cgst,
    sgst,
    igst,
    finalAmount: round2(taxableAmount + cgst + sgst + igst),
  };
}

function numberToIndianWords(amount) {
  const num = Math.round(Number(amount) || 0);
  if (num === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n) => {
    if (n < 20) return ones[n];
    return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
  };

  const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    const prefix = h ? ones[h] + ' Hundred' : '';
    const space = h && rem ? ' ' : '';
    return prefix + space + (rem ? twoDigits(rem) : '');
  };

  let n = num;
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));

  return `Rupees ${parts.join(' ')} Only`;
}

// Indian financial year runs April to March (e.g. 2026-27)
function getFinancialYear(date = new Date()) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

module.exports = {
  round2,
  calculateLineGST,
  numberToIndianWords,
  getFinancialYear,
};
