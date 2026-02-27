package com.scaler.paymentservicefeb24deepakkasera.paymentGateways;

import org.springframework.stereotype.Component;

@Component("razorpaypaymentgateway")
public class RazorpayPaymentGateway implements PaymentGateway {
    @Override
    public String initiatePayment(Long orderId) {
            return "";
    }
}
